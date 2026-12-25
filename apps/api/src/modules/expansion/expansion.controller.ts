import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Get,
  Headers,
  Inject,
  NotFoundException,
  Param,
  Post,
  Put,
  Query,
  Req,
  Sse,
  SetMetadata,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import {
  CURRICULUM_TEMPLATES,
  DEFAULT_EARLY_WARNING_WEIGHTS,
  autoAssignDailyCovers,
  buildGpsPingsCsv,
  buildTripLogsCsv,
  calculateStopEtas,
  canTransitionTripStatus,
  computeTripProgressPct,
  convertScoreToCurriculumGrade,
  evaluateStudentRisk,
  rankSubstituteCandidates,
  summarizeAnnouncementReceipts,
  type CurriculumFrameworkCode,
  type DriverStatusEvent,
  type ExpansionTrip,
  type RouteStopCoord,
  type TripPingRecord,
  type TripStatus,
} from '@manara/domain';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { buildActiveTenantUsersScope, buildAnnouncementTenantScope, buildTenantBranchRelationScope, buildTenantTeacherScope } from './expansion-tenant-scope';
import {
  BranchScopeGuard,
  JwtAuthGuard,
  PERMISSIONS_KEY,
  PermissionsGuard,
  type VerifiedRequestUser,
} from '../../common/guards/auth.guards';
import {
  type MessagingProviderPort,
  PortalWorkspaceBroker,
  TripStreamBroker,
  WebhookDeliveryBroker,
  WhatsAppDispatchBroker,
  hashSecret,
  verifyWebhookHmac,
} from './provider-ports';

export const MESSAGING_PORT = Symbol('MESSAGING_PORT');
export const TRIP_STREAM_BROKER = Symbol('TRIP_STREAM_BROKER');
export const WEBHOOK_DELIVERY_BROKER = Symbol('WEBHOOK_DELIVERY_BROKER');
export const PORTAL_WORKSPACE_BROKER = Symbol('PORTAL_WORKSPACE_BROKER');
export const WHATSAPP_DISPATCH_BROKER = Symbol('WHATSAPP_DISPATCH_BROKER');

type AuthedRequest = { user: VerifiedRequestUser; activeBranchId?: string };

const TripStatusSchema = z.object({
  status: z.enum(['scheduled', 'active', 'completed', 'cancelled']),
});

const TripPingSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  speedKph: z.number().min(0).max(120).optional(),
  heading: z.number().min(0).max(360).optional(),
  advanceStopSeq: z.number().int().min(0).max(100).optional(),
});

const BoardingSchema = z.object({
  studentId: z.string().min(1).max(120),
  status: z.enum(['pending', 'boarded', 'dropped', 'absent_no_show']),
});

const TransportPingsQuerySchema = z.object({
  tripId: z.string().min(1).max(120).optional(),
  serviceDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  limit: z.coerce.number().int().min(1).max(1000).default(250),
});

const TransportExportQuerySchema = z.object({
  kind: z.enum(['logs', 'pings']).default('logs'),
  tripId: z.string().min(1).max(120).optional(),
  serviceDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  lang: z.enum(['ar', 'en']).default('en'),
});

const AssignCoverSchema = z.object({
  substituteTeacherId: z.string().min(1).max(120),
  substituteTeacherEn: z.string().min(1).max(200),
  substituteTeacherAr: z.string().min(1).max(200),
});

const ReportAbsenceSchema = z.object({
  teacherId: z.string().min(1).max(120),
  serviceDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  dayOfWeek: z.enum(['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']),
  branchId: z.string().min(1).max(120),
  reason: z.enum(['sick_leave', 'emergency', 'official_duty', 'training']).default('sick_leave'),
  autoAssign: z.boolean().default(false),
});

const AutoAssignCoverSchema = z.object({
  serviceDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  sameBranchOnly: z.boolean().default(false),
  notifySubstitutes: z.boolean().default(true),
});

const WhatsAppTestSchema = z.object({
  templateCode: z.string().min(1).max(80),
  recipientRef: z.string().min(3).max(120),
  bodyPreview: z.string().min(1).max(1000),
  branchId: z.string().optional(),
  triggerEvent: z.string().max(80).optional(),
  simulateFailure: z.boolean().default(false),
});

const WhatsAppStatusTransitionSchema = z.object({
  status: z.enum(['delivered_sandbox', 'read', 'failed']),
  errorMessage: z.string().max(300).optional(),
});

const BiometricPunchSchema = z.object({
  deviceCode: z.string().min(1).max(80),
  externalUserCode: z.string().min(1).max(80),
  direction: z.enum(['check_in', 'check_out']).default('check_in'),
  branchId: z.string().min(1).max(80),
  punchedAt: z.string().datetime().optional(),
});

const RiskRuleSchema = z.object({
  absenceThresholdPct: z.number().min(1).max(100),
  absenceWeight: z.number().int().min(0).max(100),
  consecutiveAbsenceWeight: z.number().int().min(0).max(100),
  gradeDropThresholdPct: z.number().min(1).max(100),
  gradeDropWeight: z.number().int().min(0).max(100),
  behaviorIncidentWeight: z.number().int().min(0).max(100),
  missingTaskWeight: z.number().int().min(0).max(100),
});

const InterventionSchema = z.object({
  note: z.string().min(2).max(1000),
});

const CreateApiClientSchema = z.object({
  name: z.string().min(2).max(120),
  scopes: z.array(z.enum(['rostering.read', 'gradebook.read', 'gradebook.write', 'batch.export'])).min(1),
  branchCode: z.string().min(1).max(40).default('ALL'),
});

const CreateBatchExportSchema = z.object({
  dataset: z.enum(['oneroster_bundle', 'students', 'attendance', 'grades']),
  format: z.enum(['csv', 'json']).default('csv'),
});

const ConvertScoreSchema = z.object({
  score: z.number().min(0).max(100),
  frameworkCode: z.enum(['national_sa', 'ib_dp', 'ib_myp', 'cambridge_igcse', 'cambridge_alevel', 'us_gpa']),
});

const WebhookEventEnum = z.enum([
  'transport.boarding',
  'transport.delay',
  'cover.assigned',
  'attendance.punch',
  'announcement.reminder',
  'early_warning.triggered',
  'finance.invoice_posted',
  'oneroster.batch_completed',
  'student.enrolled',
  'portal.excuse_submitted',
  'portal.excuse_reviewed',
]);

const PortalExcuseSchema = z.object({
  studentId: z.string().min(1).max(120),
  studentNameEn: z.string().min(1).max(200),
  studentNameAr: z.string().min(1).max(200),
  guardianId: z.string().max(120).optional().nullable(),
  guardianNameEn: z.string().max(200).optional().nullable(),
  guardianNameAr: z.string().max(200).optional().nullable(),
  type: z.enum(['medical', 'family_emergency', 'official_event', 'early_pickup']),
  targetDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  pickupTime: z.string().max(16).optional().nullable(),
  reason: z.string().min(3).max(600),
});

const ReviewPortalExcuseSchema = z.object({
  decision: z.enum(['approved', 'rejected']),
  reviewerNote: z.string().max(400).optional(),
});

const PortalPaymentEventSchema = z.object({
  invoiceNo: z.string().min(1).max(80),
  studentNameEn: z.string().min(1).max(200),
  amount: z.number().positive(),
  currency: z.string().min(1).max(12).default('SAR'),
  method: z.string().min(1).max(40),
  guardianPhone: z.string().max(40).optional(),
});

const SimulateWebhookSchema = z.object({
  eventType: WebhookEventEnum,
  endpointUrl: z.string().url().optional(),
  integrationName: z.string().min(2).max(120).optional(),
  summary: z.string().min(2).max(500).optional(),
  forceFail: z.boolean().default(true),
  simulatedHttpStatus: z
    .union([z.literal(429), z.literal(500), z.literal(502), z.literal(503), z.literal(504)])
    .optional(),
});

const RetryWebhookSchema = z.object({
  forceFail: z.boolean().default(false),
  simulatedHttpStatus: z
    .union([z.literal(429), z.literal(500), z.literal(502), z.literal(503), z.literal(504)])
    .optional(),
});

@Controller('expansion')
@UseGuards(JwtAuthGuard, PermissionsGuard, BranchScopeGuard)
export class ExpansionController {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(MESSAGING_PORT) private readonly messaging: MessagingProviderPort,
    @Inject(TRIP_STREAM_BROKER) private readonly broker: TripStreamBroker,
    @Inject(WEBHOOK_DELIVERY_BROKER) private readonly webhookBroker: WebhookDeliveryBroker,
    @Inject(PORTAL_WORKSPACE_BROKER) private readonly portalBroker: PortalWorkspaceBroker,
    @Inject(WHATSAPP_DISPATCH_BROKER) private readonly whatsappBroker: WhatsAppDispatchBroker
  ) {}

  private branchFilter(req: AuthedRequest) {
    if (req.activeBranchId) return { branchId: req.activeBranchId };
    if (req.user.role === 'super_admin') return {};
    return { branchId: { in: req.user.branchIds } };
  }

  // ---------------------------------------------------------------------------
  // 1. Live Transport Trips & Real-Time SSE Stream
  // ---------------------------------------------------------------------------

  @Get('transport/trips')
  @SetMetadata(PERMISSIONS_KEY, ['operations.view'])
  async listTrips(@Req() req: AuthedRequest) {
    const rows = await this.prisma.transportTrip.findMany({
      where: { tenantId: req.user.tenantId, ...this.branchFilter(req) },
      include: { boardings: true },
      orderBy: { updatedAt: 'desc' },
    });
    return rows.map((row: typeof rows[number]) => {
      const stops = (Array.isArray(row.stopsJson) ? row.stopsJson : []) as unknown as RouteStopCoord[];
      const lat = row.currentLat ? Number(row.currentLat) : stops[0]?.lat || 0;
      const lng = row.currentLng ? Number(row.currentLng) : stops[0]?.lng || 0;
      const speedKph = row.speedKph ? Number(row.speedKph) : 28;
      return {
        ...row,
        currentLat: lat,
        currentLng: lng,
        speedKph,
        stops,
        progressPct: computeTripProgressPct(stops.length, row.currentStopSeq, row.status as TripStatus),
        stopEtas: calculateStopEtas({ stops, currentStopSeq: row.currentStopSeq, currentLat: lat, currentLng: lng, speedKph }),
      };
    });
  }

  @Sse('transport/trips/stream')
  @SetMetadata(PERMISSIONS_KEY, ['operations.view'])
  streamTrips(@Req() req: AuthedRequest): Observable<{ data: string }> {
    return new Observable((subscriber) => {
      const allowed = req.activeBranchId ? [req.activeBranchId] : req.user.branchIds;
      const unsubscribe = this.broker.subscribe(req.user.tenantId, allowed, (event) => {
        subscriber.next({ data: JSON.stringify(event) });
      });
      return () => unsubscribe();
    });
  }

  @Post('transport/trips/:id/status')
  @SetMetadata(PERMISSIONS_KEY, ['operations.manage'])
  async transitionTrip(@Param('id') id: string, @Body() body: unknown, @Req() req: AuthedRequest) {
    const parsed = TripStatusSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    const trip = await this.prisma.transportTrip.findFirst({
      where: { id, tenantId: req.user.tenantId, ...this.branchFilter(req) },
    });
    if (!trip) throw new NotFoundException('Transport trip not found.');
    if (!canTransitionTripStatus(trip.status as TripStatus, parsed.data.status)) {
      throw new ConflictException(`Invalid trip transition from ${trip.status} to ${parsed.data.status}.`);
    }
    const updated = await this.prisma.transportTrip.update({
      where: { id: trip.id },
      data: {
        status: parsed.data.status,
        startedAt: parsed.data.status === 'active' && !trip.startedAt ? new Date() : trip.startedAt,
        endedAt: parsed.data.status === 'completed' ? new Date() : trip.endedAt,
      },
    });
    this.broker.publish({
      type: 'trip:status',
      tenantId: req.user.tenantId,
      branchId: trip.branchId,
      tripId: trip.id,
      payload: { status: updated.status, endedAt: updated.endedAt },
      emittedAt: new Date().toISOString(),
    });
    const statusDispatch = await this.messaging.sendTemplateMessage({
      tenantId: req.user.tenantId,
      branchId: trip.branchId,
      channel: 'whatsapp',
      templateCode: 'transport_status_alert',
      recipientRef: `route:${trip.routeCode}`,
      bodyPreview: `Trip ${trip.routeCode} status transitioned to ${updated.status}.`,
      triggerEvent: 'transport.status_changed',
    });
    this.whatsappBroker.record(req.user.tenantId, {
      templateCode: 'transport_status_alert',
      recipientLabel: `route:${trip.routeCode}`,
      bodyPreview: `Trip ${trip.routeCode} status transitioned to ${updated.status}.`,
      status: statusDispatch.deliveryStatus,
      providerMode: statusDispatch.providerMode,
      externalMessageId: statusDispatch.externalMessageId,
      lastError: statusDispatch.errorMessage,
      triggerEvent: 'transport.status_changed',
    });
    this.webhookBroker.dispatchOrSimulate(req.user.tenantId, {
      eventType: updated.status === 'cancelled' ? 'transport.delay' : 'transport.boarding',
      summary: `Trip ${trip.routeCode} transitioned to ${updated.status}`,
      forceFail: false,
      data: { tripId: trip.id, routeCode: trip.routeCode, status: updated.status },
    });
    return updated;
  }

  @Post('transport/trips/:id/ping')
  @SetMetadata(PERMISSIONS_KEY, ['operations.manage'])
  async recordPing(@Param('id') id: string, @Body() body: unknown, @Req() req: AuthedRequest) {
    const parsed = TripPingSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    const trip = await this.prisma.transportTrip.findFirst({
      where: { id, tenantId: req.user.tenantId, ...this.branchFilter(req) },
    });
    if (!trip) throw new NotFoundException('Transport trip not found.');
    const nextStopSeq =
      parsed.data.advanceStopSeq !== undefined ? Math.max(trip.currentStopSeq, parsed.data.advanceStopSeq) : trip.currentStopSeq;
    const [ping, updated] = await this.prisma.$transaction([
      this.prisma.tripLocationPing.create({
        data: {
          tripId: trip.id,
          lat: parsed.data.lat,
          lng: parsed.data.lng,
          speedKph: parsed.data.speedKph ?? 0,
          heading: parsed.data.heading,
        },
      }),
      this.prisma.transportTrip.update({
        where: { id: trip.id },
        data: {
          currentLat: parsed.data.lat,
          currentLng: parsed.data.lng,
          speedKph: parsed.data.speedKph ?? 0,
          currentStopSeq: nextStopSeq,
        },
      }),
    ]);
    const stops = (Array.isArray(updated.stopsJson) ? updated.stopsJson : []) as unknown as RouteStopCoord[];
    const stopEtas = calculateStopEtas({
      stops,
      currentStopSeq: updated.currentStopSeq,
      currentLat: parsed.data.lat,
      currentLng: parsed.data.lng,
      speedKph: parsed.data.speedKph,
    });
    this.broker.publish({
      type: 'trip:ping',
      tenantId: req.user.tenantId,
      branchId: trip.branchId,
      tripId: trip.id,
      payload: { lat: parsed.data.lat, lng: parsed.data.lng, currentStopSeq: nextStopSeq, stopEtas },
      emittedAt: new Date().toISOString(),
    });
    return { ping, currentStopSeq: nextStopSeq, stopEtas };
  }

  @Post('transport/trips/:id/boarding')
  @SetMetadata(PERMISSIONS_KEY, ['operations.manage'])
  async updateBoarding(@Param('id') id: string, @Body() body: unknown, @Req() req: AuthedRequest) {
    const parsed = BoardingSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    const trip = await this.prisma.transportTrip.findFirst({
      where: { id, tenantId: req.user.tenantId, ...this.branchFilter(req) },
    });
    if (!trip) throw new NotFoundException('Transport trip not found.');
    const existing = await this.prisma.tripStudentBoarding.findUnique({
      where: { tripId_studentId: { tripId: trip.id, studentId: parsed.data.studentId } },
    });
    if (!existing) throw new NotFoundException('Student boarding assignment not found on trip.');
    const updated = await this.prisma.tripStudentBoarding.update({
      where: { id: existing.id },
      data: { status: parsed.data.status, actorUserId: req.user.sub },
    });
    if (parsed.data.status === 'boarded' || parsed.data.status === 'dropped') {
      const dispatch = await this.messaging.sendTemplateMessage({
        tenantId: req.user.tenantId,
        branchId: trip.branchId,
        channel: 'whatsapp',
        templateCode: parsed.data.status === 'boarded' ? 'bus_boarding_alert' : 'bus_dropoff_alert',
        recipientRef: `guardian:${existing.studentId}`,
        bodyPreview: `${existing.studentNameEn} marked ${parsed.data.status} on ${trip.routeCode}.`,
      });
      await this.prisma.messageDispatchLog.create({
        data: {
          tenantId: req.user.tenantId,
          branchId: trip.branchId,
          channel: 'whatsapp',
          templateCode: parsed.data.status === 'boarded' ? 'bus_boarding_alert' : 'bus_dropoff_alert',
          recipientRef: `guardian:${existing.studentId}`,
          providerMode: dispatch.providerMode,
          deliveryStatus: dispatch.deliveryStatus,
          payloadSummary: `${existing.studentNameEn} (${parsed.data.status}) · ${trip.routeCode}`,
        },
      });
    }
    this.broker.publish({
      type: 'trip:boarding',
      tenantId: req.user.tenantId,
      branchId: trip.branchId,
      tripId: trip.id,
      payload: { studentId: parsed.data.studentId, status: parsed.data.status },
      emittedAt: new Date().toISOString(),
    });
    return updated;
  }

  @Get('transport/pings')
  @SetMetadata(PERMISSIONS_KEY, ['operations.view'])
  async listTripPings(@Query() query: unknown, @Req() req: AuthedRequest) {
    const parsed = TransportPingsQuerySchema.safeParse(query);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    const pings = await this.prisma.tripLocationPing.findMany({
      where: {
        trip: {
          tenantId: req.user.tenantId,
          ...this.branchFilter(req),
          ...(parsed.data.tripId ? { id: parsed.data.tripId } : {}),
          ...(parsed.data.serviceDate ? { serviceDate: parsed.data.serviceDate } : {}),
        },
      },
      include: {
        trip: {
          select: { id: true, routeCode: true, routeNameEn: true, routeNameAr: true, vehiclePlate: true, serviceDate: true },
        },
      },
      orderBy: { recordedAt: 'desc' },
      take: parsed.data.limit,
    });
    return pings.map((p: typeof pings[number]) => ({
      id: p.id,
      tripId: p.tripId,
      routeCode: p.trip.routeCode,
      lat: Number(p.lat),
      lng: Number(p.lng),
      speedKph: Number(p.speedKph),
      heading: p.heading ? Number(p.heading) : 0,
      recordedAt: p.recordedAt.toISOString(),
    }));
  }

  @Get('transport/logs')
  @SetMetadata(PERMISSIONS_KEY, ['operations.view'])
  async listTripLogs(@Query() query: unknown, @Req() req: AuthedRequest) {
    const parsed = TransportPingsQuerySchema.safeParse(query);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    const trips = await this.prisma.transportTrip.findMany({
      where: {
        tenantId: req.user.tenantId,
        ...this.branchFilter(req),
        ...(parsed.data.tripId ? { id: parsed.data.tripId } : {}),
        ...(parsed.data.serviceDate ? { serviceDate: parsed.data.serviceDate } : {}),
      },
      include: {
        _count: { select: { pings: true, boardings: true } },
      },
      orderBy: [{ serviceDate: 'desc' }, { updatedAt: 'desc' }],
      take: parsed.data.limit,
    });
    return trips.map((t: typeof trips[number]) => ({
      id: t.id,
      routeCode: t.routeCode,
      routeNameEn: t.routeNameEn,
      routeNameAr: t.routeNameAr,
      vehiclePlate: t.vehiclePlate,
      driverNameEn: t.driverNameEn,
      driverNameAr: t.driverNameAr,
      serviceDate: t.serviceDate,
      status: t.status,
      startedAt: t.startedAt?.toISOString() ?? null,
      endedAt: t.endedAt?.toISOString() ?? null,
      pingCount: t._count.pings,
      boardingCount: t._count.boardings,
    }));
  }

  @Get('transport/export')
  @SetMetadata(PERMISSIONS_KEY, ['operations.view'])
  async exportTransportCsv(@Query() query: unknown, @Req() req: AuthedRequest) {
    const parsed = TransportExportQuerySchema.safeParse(query);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    const trips = await this.prisma.transportTrip.findMany({
      where: {
        tenantId: req.user.tenantId,
        ...this.branchFilter(req),
        ...(parsed.data.tripId ? { id: parsed.data.tripId } : {}),
        ...(parsed.data.serviceDate ? { serviceDate: parsed.data.serviceDate } : {}),
      },
      include: { boardings: true, pings: { orderBy: { recordedAt: 'desc' }, take: 500 } },
      orderBy: [{ serviceDate: 'desc' }, { updatedAt: 'desc' }],
    });
    const domainTrips: ExpansionTrip[] = trips.map((t: typeof trips[number]) => ({
      id: t.id,
      routeCode: t.routeCode,
      routeNameEn: t.routeNameEn,
      routeNameAr: t.routeNameAr,
      vehiclePlate: t.vehiclePlate,
      driverNameEn: t.driverNameEn,
      driverNameAr: t.driverNameAr,
      branchId: t.branchId,
      direction: (t.direction === 'dropoff' ? 'dropoff' : 'pickup'),
      serviceDate: t.serviceDate,
      status: t.status as TripStatus,
      currentStopSeq: t.currentStopSeq,
      currentLat: t.currentLat ? Number(t.currentLat) : 0,
      currentLng: t.currentLng ? Number(t.currentLng) : 0,
      speedKph: t.speedKph ? Number(t.speedKph) : 0,
      startedAt: t.startedAt?.toISOString() ?? null,
      endedAt: t.endedAt?.toISOString() ?? null,
      stops: (Array.isArray(t.stopsJson) ? t.stopsJson : []) as unknown as RouteStopCoord[],
      boarding: t.boardings.map((b: typeof t.boardings[number]) => ({
        studentId: b.studentId,
        studentNameEn: b.studentNameEn,
        studentNameAr: b.studentNameAr,
        stopSeq: b.stopSeq,
        status: b.status as ExpansionTrip['boarding'][number]['status'],
        updatedAt: b.updatedAt.toISOString(),
      })),
      lastUpdatedAt: t.updatedAt.toISOString(),
    }));
    const pingRecords: TripPingRecord[] = trips.flatMap((t: typeof trips[number]) =>
      t.pings.map((p: typeof t.pings[number]) => ({
        id: p.id,
        tripId: t.id,
        routeCode: t.routeCode,
        lat: Number(p.lat),
        lng: Number(p.lng),
        speedKph: Number(p.speedKph),
        heading: p.heading ? Number(p.heading) : 0,
        stopSeq: null,
        recordedAt: p.recordedAt.toISOString(),
      }))
    );
    if (parsed.data.kind === 'pings') {
      return {
        filename: `bus-gps-pings-${new Date().toISOString().slice(0, 10)}.csv`,
        contentType: 'text/csv; charset=utf-8',
        csv: `\uFEFF${buildGpsPingsCsv(pingRecords, domainTrips, parsed.data.lang)}`,
      };
    }
    const events: DriverStatusEvent[] = domainTrips.flatMap((t) => {
      const list: DriverStatusEvent[] = [];
      if (t.startedAt) {
        list.push({
          id: `${t.id}-start`,
          tripId: t.id,
          routeCode: t.routeCode,
          driverNameEn: t.driverNameEn,
          driverNameAr: t.driverNameAr,
          eventType: 'trip_started',
          messageEn: `${t.routeNameEn} started`,
          messageAr: `بدأت رحلة ${t.routeNameAr}`,
          createdAt: t.startedAt,
        });
      }
      if (t.endedAt) {
        list.push({
          id: `${t.id}-end`,
          tripId: t.id,
          routeCode: t.routeCode,
          driverNameEn: t.driverNameEn,
          driverNameAr: t.driverNameAr,
          eventType: 'trip_completed',
          messageEn: `${t.routeNameEn} completed`,
          messageAr: `اكتملت رحلة ${t.routeNameAr}`,
          createdAt: t.endedAt,
        });
      }
      return list;
    });
    return {
      filename: `driver-trip-logs-${new Date().toISOString().slice(0, 10)}.csv`,
      contentType: 'text/csv; charset=utf-8',
      csv: `\uFEFF${buildTripLogsCsv(domainTrips, events, parsed.data.lang)}`,
    };
  }

  // ---------------------------------------------------------------------------
  // 2. Teacher Substitution / Cover Management
  // ---------------------------------------------------------------------------

  @Get('cover')
  @SetMetadata(PERMISSIONS_KEY, ['academics.view'])
  async listCoverSlots(@Req() req: AuthedRequest) {
    return this.prisma.teacherSubstitution.findMany({
      where: { tenantId: req.user.tenantId, ...this.branchFilter(req) },
      orderBy: [{ serviceDate: 'asc' }, { period: 'asc' }],
    });
  }

  @Get('cover/:id/candidates')
  @SetMetadata(PERMISSIONS_KEY, ['academics.view'])
  async getCoverCandidates(@Param('id') id: string, @Req() req: AuthedRequest) {
    const slot = await this.prisma.teacherSubstitution.findFirst({
      where: { id, tenantId: req.user.tenantId, ...this.branchFilter(req) },
    });
    if (!slot) throw new NotFoundException('Cover slot not found.');
    const teachers = await this.prisma.teacher.findMany({
      where: buildTenantTeacherScope(req.user.tenantId),
      include: { employee: true, timetables: true },
    });
    const activeCovers = await this.prisma.teacherSubstitution.findMany({
      where: { tenantId: req.user.tenantId, status: { in: ['assigned', 'completed'] } },
    });
    const sameDaySlots = await this.prisma.teacherSubstitution.findMany({
      where: { tenantId: req.user.tenantId, serviceDate: slot.serviceDate },
    });
    const excludedTeacherIds = new Set<string>();
    for (const row of sameDaySlots) {
      excludedTeacherIds.add(row.absentTeacherId);
      if (row.id !== slot.id && row.period === slot.period && row.status !== 'open' && row.substituteTeacherId) {
        excludedTeacherIds.add(row.substituteTeacherId);
      }
    }
    const candidates = teachers.map((t: typeof teachers[number]) => ({
      teacherId: t.id,
      nameEn: t.employee.fullNameEn,
      nameAr: t.employee.fullNameAr,
      branchId: t.employee.branchId,
      subjects: t.qualification ? [t.qualification] : [],
      busyPeriods: t.timetables.map((tt: typeof t.timetables[number]) => ({ dayOfWeek: tt.dayOfWeek, period: tt.period })),
      dailyPeriodLoad: t.timetables.filter((tt: typeof t.timetables[number]) => tt.dayOfWeek === slot.dayOfWeek).length,
      weeklyCoverCount: activeCovers.filter((c: typeof activeCovers[number]) => c.substituteTeacherId === t.id).length,
    }));
    return rankSubstituteCandidates({
      candidates,
      absentTeacherId: slot.absentTeacherId,
      branchId: slot.branchId,
      subject: slot.subjectEn,
      dayOfWeek: slot.dayOfWeek,
      period: slot.period,
      excludedTeacherIds,
    });
  }

  @Post('cover/absences')
  @SetMetadata(PERMISSIONS_KEY, ['academics.manage'])
  async reportAbsence(@Body() body: unknown, @Req() req: AuthedRequest) {
    const parsed = ReportAbsenceSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    if (req.user.role !== 'super_admin' && !req.user.branchIds.includes(parsed.data.branchId)) {
      throw new ConflictException('Branch is outside the user access scope.');
    }
    const teacher = await this.prisma.teacher.findFirst({
      where: { id: parsed.data.teacherId, ...buildTenantTeacherScope(req.user.tenantId) },
      include: {
        employee: true,
        timetables: {
          where: { dayOfWeek: parsed.data.dayOfWeek, branchId: parsed.data.branchId },
          include: { section: true, subject: true },
          orderBy: { period: 'asc' },
        },
      },
    });
    if (!teacher) throw new NotFoundException('Teacher profile not found.');

    const created = await this.prisma.$transaction(
      teacher.timetables.map((tt: typeof teacher.timetables[number]) =>
        this.prisma.teacherSubstitution.upsert({
          where: {
            tenantId_branchId_serviceDate_period_absentTeacherId: {
              tenantId: req.user.tenantId,
              branchId: parsed.data.branchId,
              serviceDate: parsed.data.serviceDate,
              period: tt.period,
              absentTeacherId: teacher.id,
            },
          },
          update: {},
          create: {
            tenantId: req.user.tenantId,
            branchId: parsed.data.branchId,
            timetableId: tt.id,
            serviceDate: parsed.data.serviceDate,
            dayOfWeek: parsed.data.dayOfWeek,
            period: tt.period,
            startTime: tt.startTime,
            sectionLabel: tt.section.code,
            subjectEn: tt.subject.nameEn,
            subjectAr: tt.subject.nameAr,
            absentTeacherId: teacher.id,
            absentTeacherEn: teacher.employee.fullNameEn,
            absentTeacherAr: teacher.employee.fullNameAr,
            status: 'open',
          },
        })
      )
    );

    if (parsed.data.autoAssign && created.length > 0) {
      const auto = await this.runAutoAssignForDate(req, parsed.data.serviceDate, false, true);
      return { createdSlots: created.length, autoAssign: auto };
    }
    return { createdSlots: created.length, slots: created };
  }

  private async runAutoAssignForDate(
    req: AuthedRequest,
    serviceDate: string,
    sameBranchOnly: boolean,
    notifySubstitutes: boolean
  ) {
    const daySlots = await this.prisma.teacherSubstitution.findMany({
      where: { tenantId: req.user.tenantId, serviceDate, ...this.branchFilter(req) },
      orderBy: [{ period: 'asc' }],
    });
    const teachers = await this.prisma.teacher.findMany({
      where: buildTenantTeacherScope(req.user.tenantId),
      include: { employee: true, timetables: true },
    });
    const activeCovers = await this.prisma.teacherSubstitution.findMany({
      where: { tenantId: req.user.tenantId, status: { in: ['assigned', 'completed'] } },
    });
    const absentTeacherIds = new Set(daySlots.map((s: typeof daySlots[number]) => s.absentTeacherId));
    const result = autoAssignDailyCovers({
      serviceDate,
      sameBranchOnly,
      absentTeacherIds,
      coverSlots: daySlots.map((s: typeof daySlots[number]) => ({
        id: s.id,
        branchId: s.branchId,
        serviceDate: s.serviceDate,
        dayOfWeek: s.dayOfWeek,
        period: s.period,
        startTime: s.startTime,
        sectionLabel: s.sectionLabel,
        subjectEn: s.subjectEn,
        subjectAr: s.subjectAr,
        absentTeacherId: s.absentTeacherId,
        absentTeacherEn: s.absentTeacherEn,
        absentTeacherAr: s.absentTeacherAr,
        substituteTeacherId: s.substituteTeacherId,
        substituteTeacherEn: s.substituteTeacherEn,
        substituteTeacherAr: s.substituteTeacherAr,
        status: s.status as 'open' | 'assigned' | 'completed',
      })),
      teachers: teachers.map((t: typeof teachers[number]) => ({
        teacherId: t.id,
        nameEn: t.employee.fullNameEn,
        nameAr: t.employee.fullNameAr,
        branchId: t.employee.branchId,
        subjects: t.qualification ? [t.qualification] : [],
        busyPeriods: t.timetables.map((tt: typeof t.timetables[number]) => ({ dayOfWeek: tt.dayOfWeek, period: tt.period })),
        dailyPeriodLoad: t.timetables.filter((tt: typeof t.timetables[number]) => tt.dayOfWeek === (daySlots[0]?.dayOfWeek ?? 'Tue')).length,
        weeklyCoverCount: activeCovers.filter((c: typeof activeCovers[number]) => c.substituteTeacherId === t.id).length,
      })),
    });

    if (result.assignments.length > 0) {
      await this.prisma.$transaction(
        result.assignments.map((proposal) =>
          this.prisma.teacherSubstitution.update({
            where: { id: proposal.slotId },
            data: {
              substituteTeacherId: proposal.teacherId,
              substituteTeacherEn: proposal.teacherNameEn,
              substituteTeacherAr: proposal.teacherNameAr,
              status: 'assigned',
              assignedAt: new Date(),
            },
          })
        )
      );

      if (notifySubstitutes) {
        for (const proposal of result.assignments) {
          const slot = daySlots.find((s: typeof daySlots[number]) => s.id === proposal.slotId);
          if (!slot) continue;
          const dispatch = await this.messaging.sendTemplateMessage({
            tenantId: req.user.tenantId,
            branchId: slot.branchId,
            channel: 'whatsapp',
            templateCode: 'teacher_cover_assigned',
            recipientRef: `teacher:${proposal.teacherId}`,
            bodyPreview: `Cover assigned: ${slot.subjectEn} (${slot.sectionLabel}) P${slot.period} at ${slot.startTime}.`,
          });
          await this.prisma.messageDispatchLog.create({
            data: {
              tenantId: req.user.tenantId,
              branchId: slot.branchId,
              channel: 'whatsapp',
              templateCode: 'teacher_cover_assigned',
              recipientRef: `teacher:${proposal.teacherId}`,
              providerMode: dispatch.providerMode,
              deliveryStatus: dispatch.deliveryStatus,
              payloadSummary: `${proposal.teacherNameEn} → ${slot.sectionLabel} P${slot.period}`,
            },
          });
        }
      }
    }

    return result;
  }

  @Post('cover/auto-assign')
  @SetMetadata(PERMISSIONS_KEY, ['academics.manage'])
  async autoAssignCover(@Body() body: unknown, @Req() req: AuthedRequest) {
    const parsed = AutoAssignCoverSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    return this.runAutoAssignForDate(
      req,
      parsed.data.serviceDate,
      parsed.data.sameBranchOnly,
      parsed.data.notifySubstitutes
    );
  }

  @Post('cover/:id/assign')
  @SetMetadata(PERMISSIONS_KEY, ['academics.manage'])
  async assignCover(@Param('id') id: string, @Body() body: unknown, @Req() req: AuthedRequest) {
    const parsed = AssignCoverSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    const slot = await this.prisma.teacherSubstitution.findFirst({
      where: { id, tenantId: req.user.tenantId, ...this.branchFilter(req) },
    });
    if (!slot) throw new NotFoundException('Cover slot not found.');
    const doubleBooked = await this.prisma.teacherSubstitution.findFirst({
      where: {
        tenantId: req.user.tenantId,
        serviceDate: slot.serviceDate,
        period: slot.period,
        substituteTeacherId: parsed.data.substituteTeacherId,
        id: { not: slot.id },
      },
    });
    if (doubleBooked) {
      throw new ConflictException('Substitute teacher is already assigned to another cover in this period.');
    }
    const updated = await this.prisma.teacherSubstitution.update({
      where: { id: slot.id },
      data: {
        substituteTeacherId: parsed.data.substituteTeacherId,
        substituteTeacherEn: parsed.data.substituteTeacherEn,
        substituteTeacherAr: parsed.data.substituteTeacherAr,
        status: 'assigned',
        assignedAt: new Date(),
      },
    });
    const dispatch = await this.messaging.sendTemplateMessage({
      tenantId: req.user.tenantId,
      branchId: slot.branchId,
      channel: 'whatsapp',
      templateCode: 'teacher_cover_assigned',
      recipientRef: `teacher:${parsed.data.substituteTeacherId}`,
      bodyPreview: `Cover assigned: ${slot.subjectEn} (${slot.sectionLabel}) P${slot.period} at ${slot.startTime}.`,
      triggerEvent: 'cover.assigned',
    });
    this.whatsappBroker.record(req.user.tenantId, {
      templateCode: 'teacher_cover_assigned',
      recipientLabel: parsed.data.substituteTeacherEn,
      bodyPreview: `Cover assigned: ${slot.subjectEn} (${slot.sectionLabel}) P${slot.period} at ${slot.startTime}.`,
      status: dispatch.deliveryStatus,
      providerMode: dispatch.providerMode,
      externalMessageId: dispatch.externalMessageId,
      lastError: dispatch.errorMessage,
      triggerEvent: 'cover.assigned',
    });
    this.webhookBroker.dispatchOrSimulate(req.user.tenantId, {
      eventType: 'cover.assigned',
      summary: `${parsed.data.substituteTeacherEn} assigned to ${slot.sectionLabel} P${slot.period}`,
      forceFail: false,
      data: { slotId: slot.id, substituteTeacherId: parsed.data.substituteTeacherId, period: slot.period },
    });
    return updated;
  }

  @Post('cover/:id/unassign')
  @SetMetadata(PERMISSIONS_KEY, ['academics.manage'])
  async unassignCover(@Param('id') id: string, @Req() req: AuthedRequest) {
    const slot = await this.prisma.teacherSubstitution.findFirst({
      where: { id, tenantId: req.user.tenantId, ...this.branchFilter(req) },
    });
    if (!slot) throw new NotFoundException('Cover slot not found.');
    return this.prisma.teacherSubstitution.update({
      where: { id: slot.id },
      data: {
        substituteTeacherId: null,
        substituteTeacherEn: null,
        substituteTeacherAr: null,
        status: 'open',
        assignedAt: null,
      },
    });
  }

  @Post('cover/:id/complete')
  @SetMetadata(PERMISSIONS_KEY, ['academics.manage'])
  async completeCover(@Param('id') id: string, @Req() req: AuthedRequest) {
    const slot = await this.prisma.teacherSubstitution.findFirst({
      where: { id, tenantId: req.user.tenantId, ...this.branchFilter(req) },
    });
    if (!slot) throw new NotFoundException('Cover slot not found.');
    if (!slot.substituteTeacherId) {
      throw new ConflictException('Cannot complete a cover slot with no assigned substitute.');
    }
    return this.prisma.teacherSubstitution.update({
      where: { id: slot.id },
      data: { status: 'completed' },
    });
  }

  // ---------------------------------------------------------------------------
  // 3. Announcement Read Receipts
  // ---------------------------------------------------------------------------

  @Get('announcements/reach')
  @SetMetadata(PERMISSIONS_KEY, ['communication.view'])
  async getAnnouncementReach(@Req() req: AuthedRequest) {
    const announcements = await this.prisma.announcement.findMany({
      where: buildAnnouncementTenantScope(req.user.tenantId, req.user.branchIds, req.activeBranchId, req.user.role === 'super_admin'),
      orderBy: { publishedAt: 'desc' },
      take: 25,
    });
    const receipts = await this.prisma.announcementReadReceipt.findMany({
      where: { tenantId: req.user.tenantId },
    });
    const targetUsers = await this.prisma.user.findMany({ where: buildActiveTenantUsersScope(req.user.tenantId), select: { id: true } });
    const targetIds = targetUsers.map((u: typeof targetUsers[number]) => u.id);
    return announcements.map((ann: typeof announcements[number]) => ({
      ...ann,
      reach: summarizeAnnouncementReceipts(
        targetIds,
        receipts.map((r: typeof receipts[number]) => ({
          announcementId: r.announcementId,
          userId: r.userId,
          readAt: r.readAt.toISOString(),
          acknowledgedAt: r.acknowledgedAt ? r.acknowledgedAt.toISOString() : null,
          channel: r.channel as 'portal' | 'whatsapp_sandbox' | 'whatsapp_live',
        })),
        ann.id
      ),
    }));
  }

  @Post('announcements/:id/read')
  async markAnnouncementRead(@Param('id') announcementId: string, @Req() req: AuthedRequest) {
    return this.prisma.announcementReadReceipt.upsert({
      where: { announcementId_userId: { announcementId, userId: req.user.sub } },
      update: { acknowledgedAt: new Date() },
      create: { tenantId: req.user.tenantId, announcementId, userId: req.user.sub, channel: 'portal' },
    });
  }

  @Post('announcements/:id/remind')
  @SetMetadata(PERMISSIONS_KEY, ['communication.manage'])
  async remindUnread(@Param('id') announcementId: string, @Req() req: AuthedRequest) {
    const dispatch = await this.messaging.sendTemplateMessage({
      tenantId: req.user.tenantId,
      branchId: req.activeBranchId,
      channel: 'whatsapp',
      templateCode: 'announcement_reminder',
      recipientRef: `announcement:${announcementId}:unread`,
      bodyPreview: `Reminder sent for announcement ${announcementId} to unread recipients.`,
    });
    return this.prisma.messageDispatchLog.create({
      data: {
        tenantId: req.user.tenantId,
        branchId: req.activeBranchId,
        channel: 'whatsapp',
        templateCode: 'announcement_reminder',
        recipientRef: `announcement:${announcementId}:unread`,
        providerMode: dispatch.providerMode,
        deliveryStatus: dispatch.deliveryStatus,
        payloadSummary: `Unread reminder dispatched (${dispatch.externalMessageId})`,
      },
    });
  }

  // ---------------------------------------------------------------------------
  // 4. Multi-Curriculum Templates & Early Warning Analytics
  // ---------------------------------------------------------------------------

  @Get('curriculum/templates')
  getCurriculumTemplates() {
    return CURRICULUM_TEMPLATES;
  }

  @Post('curriculum/convert')
  convertScore(@Body() body: unknown) {
    const parsed = ConvertScoreSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    return convertScoreToCurriculumGrade(parsed.data.score, parsed.data.frameworkCode as CurriculumFrameworkCode);
  }

  @Get('early-warning')
  @SetMetadata(PERMISSIONS_KEY, ['reports.view'])
  async getEarlyWarning(@Req() req: AuthedRequest) {
    const rule = await this.prisma.earlyWarningRule.findFirst({
      where: { tenantId: req.user.tenantId, branchId: req.activeBranchId ?? null },
    });
    const weights = rule
      ? {
          absenceThresholdPct: Number(rule.absenceThresholdPct),
          absenceWeight: rule.absenceWeight,
          consecutiveAbsenceWeight: rule.consecutiveAbsenceWeight,
          gradeDropThresholdPct: Number(rule.gradeDropThresholdPct),
          gradeDropWeight: rule.gradeDropWeight,
          behaviorIncidentWeight: rule.behaviorIncidentWeight,
          missingTaskWeight: rule.missingTaskWeight,
        }
      : DEFAULT_EARLY_WARNING_WEIGHTS;
    const snapshots = await this.prisma.studentRiskSnapshot.findMany({
      where: { tenantId: req.user.tenantId, ...this.branchFilter(req) },
      orderBy: [{ score: 'desc' }, { evaluatedAt: 'desc' }],
      take: 100,
    });
    return { weights, snapshots };
  }

  @Put('early-warning/rules')
  @SetMetadata(PERMISSIONS_KEY, ['academics.manage'])
  async saveRiskRules(@Body() body: unknown, @Req() req: AuthedRequest) {
    const parsed = RiskRuleSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    const existing = await this.prisma.earlyWarningRule.findFirst({
      where: { tenantId: req.user.tenantId, branchId: req.activeBranchId ?? null },
    });
    if (existing) {
      return this.prisma.earlyWarningRule.update({ where: { id: existing.id }, data: parsed.data });
    }
    return this.prisma.earlyWarningRule.create({
      data: { tenantId: req.user.tenantId, branchId: req.activeBranchId ?? null, ...parsed.data },
    });
  }

  @Post('early-warning/:studentId/intervention')
  @SetMetadata(PERMISSIONS_KEY, ['students.update'])
  async logIntervention(@Param('studentId') studentId: string, @Body() body: unknown, @Req() req: AuthedRequest) {
    const parsed = InterventionSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    const snapshot = await this.prisma.studentRiskSnapshot.findFirst({
      where: { tenantId: req.user.tenantId, studentId, ...this.branchFilter(req) },
      orderBy: { evaluatedAt: 'desc' },
    });
    if (!snapshot) {
      const evaluated = evaluateStudentRisk({
        studentId,
        absenceRatePct: 0,
        consecutiveAbsences: 0,
        gradeDropPct: 0,
        behaviorIncidents: 0,
        missingTasks: 0,
      });
      return this.prisma.studentRiskSnapshot.create({
        data: {
          tenantId: req.user.tenantId,
          branchId: req.activeBranchId || req.user.branchIds[0],
          studentId,
          score: evaluated.score,
          tier: evaluated.tier,
          factorsJson: evaluated.factors as unknown as object,
          interventionNote: parsed.data.note,
        },
      });
    }
    return this.prisma.studentRiskSnapshot.update({
      where: { id: snapshot.id },
      data: { interventionNote: parsed.data.note },
    });
  }

  // ---------------------------------------------------------------------------
  // 5. WhatsApp & Biometric/RFID Connector Sandbox Ports
  // ---------------------------------------------------------------------------

  @Get('connectors/whatsapp/status')
  @SetMetadata(PERMISSIONS_KEY, ['settings.view'])
  getWhatsAppConnectorStatus(@Req() req: AuthedRequest) {
    const provider = this.messaging.getProviderStatus();
    const brokerState = this.whatsappBroker.list(req.user.tenantId);
    return {
      ...provider,
      health: brokerState.health,
      templates: brokerState.templates,
      recentMessages: brokerState.messages.slice(0, 20),
    };
  }

  @Get('connectors/logs')
  @SetMetadata(PERMISSIONS_KEY, ['settings.view'])
  async listConnectorLogs(@Req() req: AuthedRequest) {
    const [messages, punches] = await Promise.all([
      this.prisma.messageDispatchLog.findMany({ where: { tenantId: req.user.tenantId }, orderBy: { createdAt: 'desc' }, take: 50 }),
      this.prisma.biometricPunchLog.findMany({ where: { tenantId: req.user.tenantId, ...this.branchFilter(req) }, orderBy: { punchedAt: 'desc' }, take: 50 }),
    ]);
    const provider = this.messaging.getProviderStatus();
    const brokerLogs = this.whatsappBroker.list(req.user.tenantId);
    return {
      providerMode: provider.providerMode,
      metaCloudConfigured: provider.metaCloudConfigured,
      automatedTriggers: provider.automatedTriggers,
      health: brokerLogs.health,
      messages: messages.length > 0 ? messages : brokerLogs.messages.map((m) => ({
        id: m.id,
        channel: m.channel,
        templateCode: m.templateCode,
        recipientRef: m.recipientLabel,
        deliveryStatus: m.status,
        payloadSummary: m.bodyPreview,
        createdAt: m.createdAt,
        providerMode: m.providerMode ?? provider.providerMode,
        retryCount: m.retryCount ?? 0,
        lastError: m.lastError ?? null,
        triggerEvent: m.triggerEvent ?? null,
      })),
      punches,
    };
  }

  @Post('connectors/whatsapp/test')
  @SetMetadata(PERMISSIONS_KEY, ['communication.manage'])
  async sendWhatsAppTest(@Body() body: unknown, @Req() req: AuthedRequest) {
    const parsed = WhatsAppTestSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    const result = await this.messaging.sendTemplateMessage({
      tenantId: req.user.tenantId,
      branchId: parsed.data.branchId || req.activeBranchId,
      channel: 'whatsapp',
      templateCode: parsed.data.templateCode,
      recipientRef: parsed.data.recipientRef,
      bodyPreview: parsed.data.bodyPreview,
      triggerEvent: parsed.data.triggerEvent,
      simulateFailure: parsed.data.simulateFailure,
    });
    const tracked = this.whatsappBroker.record(req.user.tenantId, {
      templateCode: parsed.data.templateCode,
      recipientLabel: parsed.data.recipientRef,
      bodyPreview: parsed.data.bodyPreview,
      status: result.deliveryStatus,
      providerMode: result.providerMode,
      externalMessageId: result.externalMessageId,
      lastError: result.errorMessage,
      triggerEvent: parsed.data.triggerEvent,
    });
    const persisted = await this.prisma.messageDispatchLog.create({
      data: {
        tenantId: req.user.tenantId,
        branchId: parsed.data.branchId || req.activeBranchId,
        channel: 'whatsapp',
        templateCode: parsed.data.templateCode,
        recipientRef: parsed.data.recipientRef,
        providerMode: result.providerMode,
        deliveryStatus: result.deliveryStatus,
        payloadSummary: parsed.data.bodyPreview,
      },
    }).catch(() => null);
    return persisted ? { ...persisted, externalMessageId: result.externalMessageId, errorMessage: result.errorMessage ?? null, brokerId: tracked.id } : tracked;
  }

  @Post('connectors/whatsapp/:id/status')
  @SetMetadata(PERMISSIONS_KEY, ['communication.manage'])
  async transitionWhatsAppStatus(@Param('id') id: string, @Body() body: unknown, @Req() req: AuthedRequest) {
    const parsed = WhatsAppStatusTransitionSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    const updated = this.whatsappBroker.transitionStatus(
      req.user.tenantId,
      id,
      parsed.data.status,
      parsed.data.errorMessage
    );
    await this.prisma.messageDispatchLog.updateMany({
      where: { id, tenantId: req.user.tenantId },
      data: { deliveryStatus: parsed.data.status },
    }).catch(() => undefined);
    if (!updated) {
      return { id, status: parsed.data.status, updatedAt: new Date().toISOString() };
    }
    return updated;
  }

  @Post('connectors/biometric/punch')
  @SetMetadata(PERMISSIONS_KEY, ['attendance.create'])
  async ingestBiometricPunch(
    @Body() body: unknown,
    @Headers('x-biometric-signature') signature: string | undefined,
    @Req() req: AuthedRequest
  ) {
    const webhookSecret = process.env.BIOMETRIC_WEBHOOK_SECRET || '';
    if (webhookSecret && process.env.NODE_ENV === 'production') {
      if (!verifyWebhookHmac(JSON.stringify(body), signature, webhookSecret)) {
        throw new UnauthorizedException('Invalid biometric webhook signature.');
      }
    }
    const parsed = BiometricPunchSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    if (req.user.role !== 'super_admin' && !req.user.branchIds.includes(parsed.data.branchId)) {
      throw new UnauthorizedException('Branch access denied for biometric device.');
    }
    const punchedAt = parsed.data.punchedAt ? new Date(parsed.data.punchedAt) : new Date();
    const student = await this.prisma.student.findFirst({
      where: { studentNo: parsed.data.externalUserCode, branchId: parsed.data.branchId },
    });
    const employee = !student
      ? await this.prisma.employee.findFirst({
          where: { employeeNo: parsed.data.externalUserCode, branchId: parsed.data.branchId },
        })
      : null;
    const resolutionStatus = student ? 'matched_student' : employee ? 'matched_employee' : 'unmatched';
    const existing = await this.prisma.biometricPunchLog.findUnique({
      where: {
        tenantId_deviceCode_externalUserCode_punchedAt: {
          tenantId: req.user.tenantId,
          deviceCode: parsed.data.deviceCode,
          externalUserCode: parsed.data.externalUserCode,
          punchedAt,
        },
      },
    });
    if (existing) {
      return { ...existing, resolutionStatus: 'duplicate' };
    }
    return this.prisma.biometricPunchLog.create({
      data: {
        tenantId: req.user.tenantId,
        branchId: parsed.data.branchId,
        deviceCode: parsed.data.deviceCode,
        externalUserCode: parsed.data.externalUserCode,
        direction: parsed.data.direction,
        resolutionStatus,
        resolvedEntityId: student?.id ?? employee?.id ?? null,
        resolvedName: student ? `${student.firstNameEn} ${student.lastNameEn}` : employee?.fullNameEn ?? null,
        punchedAt,
      },
    });
  }

  // ---------------------------------------------------------------------------
  // 6. OAuth 2.0 Integration API Clients & Batch Export Jobs
  // ---------------------------------------------------------------------------

  @Get('clients')
  @SetMetadata(PERMISSIONS_KEY, ['settings.view'])
  async listApiClients(@Req() req: AuthedRequest) {
    return this.prisma.integrationApiClient.findMany({
      where: { tenantId: req.user.tenantId },
      select: {
        id: true,
        name: true,
        clientId: true,
        scopes: true,
        branchCode: true,
        status: true,
        lastUsedAt: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  @Post('clients')
  @SetMetadata(PERMISSIONS_KEY, ['settings.manage'])
  async createApiClient(@Body() body: unknown, @Req() req: AuthedRequest) {
    const parsed = CreateApiClientSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    const clientId = `mmk_${randomBytes(8).toString('hex')}`;
    const rawSecret = `sec_${randomBytes(24).toString('base64url')}`;
    const created = await this.prisma.integrationApiClient.create({
      data: {
        tenantId: req.user.tenantId,
        name: parsed.data.name,
        clientId,
        secretHash: hashSecret(rawSecret),
        scopes: parsed.data.scopes,
        branchCode: parsed.data.branchCode,
      },
    });
    // Secret is returned exactly once upon creation and never retrievable again.
    return {
      id: created.id,
      name: created.name,
      clientId: created.clientId,
      clientSecret: rawSecret,
      scopes: created.scopes,
      branchCode: created.branchCode,
      status: created.status,
      createdAt: created.createdAt,
    };
  }

  @Post('clients/:id/revoke')
  @SetMetadata(PERMISSIONS_KEY, ['settings.manage'])
  async revokeApiClient(@Param('id') id: string, @Req() req: AuthedRequest) {
    const client = await this.prisma.integrationApiClient.findFirst({
      where: { id, tenantId: req.user.tenantId },
    });
    if (!client) throw new NotFoundException('API client not found.');
    return this.prisma.integrationApiClient.update({
      where: { id: client.id },
      data: { status: 'revoked' },
      select: { id: true, clientId: true, status: true },
    });
  }

  @Get('batch-exports')
  @SetMetadata(PERMISSIONS_KEY, ['reports.view'])
  async listBatchExports(@Req() req: AuthedRequest) {
    return this.prisma.batchExportJob.findMany({
      where: { tenantId: req.user.tenantId },
      orderBy: { createdAt: 'desc' },
      take: 30,
    });
  }

  @Post('batch-exports')
  @SetMetadata(PERMISSIONS_KEY, ['reports.export'])
  async triggerBatchExport(@Body() body: unknown, @Req() req: AuthedRequest) {
    const parsed = CreateBatchExportSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    const tenantBranch = buildTenantBranchRelationScope(req.user.tenantId, req.user.branchIds, req.activeBranchId, req.user.role === 'super_admin');
    const count =
      parsed.data.dataset === 'students'
        ? await this.prisma.student.count({ where: { branch: tenantBranch } })
        : parsed.data.dataset === 'attendance'
          ? await this.prisma.attendance.count({ where: { branch: tenantBranch } })
          : parsed.data.dataset === 'grades'
            ? await this.prisma.grade.count({ where: { student: { branch: tenantBranch } } })
            : await this.prisma.enrollment.count({ where: { branch: tenantBranch } });
    return this.prisma.batchExportJob.create({
      data: {
        tenantId: req.user.tenantId,
        requestedBy: req.user.sub,
        dataset: parsed.data.dataset,
        format: parsed.data.format,
        status: 'completed',
        rowCount: count,
        artifactRef: `batch://${parsed.data.dataset}-${Date.now()}.${parsed.data.format}`,
        completedAt: new Date(),
      },
    });
  }

  // ---------------------------------------------------------------------------
  // 7. Outbound External ERP Webhook Delivery Logs & Retry Simulation
  // ---------------------------------------------------------------------------

  @Get('webhooks')
  @SetMetadata(PERMISSIONS_KEY, ['settings.view'])
  listWebhookDeliveries(@Req() req: AuthedRequest) {
    return this.webhookBroker.list(req.user.tenantId);
  }

  @Post('webhooks/subscriptions/:id/toggle')
  @SetMetadata(PERMISSIONS_KEY, ['settings.manage'])
  toggleWebhookSubscription(@Param('id') id: string, @Req() req: AuthedRequest) {
    const updated = this.webhookBroker.toggleSubscription(req.user.tenantId, id);
    if (!updated) throw new NotFoundException('Webhook subscription not found.');
    return updated;
  }

  @Post('webhooks/simulate')
  @SetMetadata(PERMISSIONS_KEY, ['settings.manage'])
  simulateWebhookDelivery(@Body() body: unknown, @Req() req: AuthedRequest) {
    const parsed = SimulateWebhookSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    return this.webhookBroker.dispatchOrSimulate(req.user.tenantId, parsed.data);
  }

  @Post('webhooks/retry-failed')
  @SetMetadata(PERMISSIONS_KEY, ['settings.manage'])
  retryAllFailedWebhooks(@Req() req: AuthedRequest) {
    return this.webhookBroker.retryAllFailed(req.user.tenantId);
  }

  @Post('webhooks/:id/retry')
  @SetMetadata(PERMISSIONS_KEY, ['settings.manage'])
  retryWebhookDelivery(@Param('id') id: string, @Body() body: unknown, @Req() req: AuthedRequest) {
    const parsed = RetryWebhookSchema.safeParse(body ?? {});
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    const updated = this.webhookBroker.retryOne(req.user.tenantId, id, parsed.data);
    if (!updated) throw new NotFoundException('Webhook delivery record not found.');
    return updated;
  }

  // ---------------------------------------------------------------------------
  // 8. Parent & Student Portal Workflows (Excuses, Homework, Receipts & Alerts)
  // ---------------------------------------------------------------------------

  @Get('portal')
  getPortalWorkspace(@Req() req: AuthedRequest) {
    return this.portalBroker.getSnapshot(req.user.tenantId);
  }

  @Post('portal/excuses')
  async submitPortalExcuse(@Body() body: unknown, @Req() req: AuthedRequest) {
    const parsed = PortalExcuseSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    const excuse = this.portalBroker.submitExcuse(req.user.tenantId, parsed.data);
    const recipientRef = `guardian:${parsed.data.guardianId || parsed.data.studentId}`;
    const bodyPreview = `Excuse (${parsed.data.type}) submitted for ${parsed.data.studentNameEn} on ${parsed.data.targetDate}.`;
    const whatsappAlert = await this.messaging.sendTemplateMessage({
      tenantId: req.user.tenantId,
      branchId: req.activeBranchId,
      channel: 'whatsapp',
      templateCode: 'attendance_excuse_submitted',
      recipientRef,
      bodyPreview,
      triggerEvent: 'portal.excuse_submitted',
    });
    this.whatsappBroker.record(req.user.tenantId, {
      templateCode: 'attendance_excuse_submitted',
      recipientLabel: recipientRef,
      bodyPreview,
      status: whatsappAlert.deliveryStatus,
      providerMode: whatsappAlert.providerMode,
      externalMessageId: whatsappAlert.externalMessageId,
      lastError: whatsappAlert.errorMessage,
      triggerEvent: 'portal.excuse_submitted',
    });
    await this.prisma.messageDispatchLog.create({
      data: {
        tenantId: req.user.tenantId,
        branchId: req.activeBranchId,
        channel: 'whatsapp',
        templateCode: 'attendance_excuse_submitted',
        recipientRef,
        providerMode: whatsappAlert.providerMode,
        deliveryStatus: whatsappAlert.deliveryStatus,
        payloadSummary: bodyPreview,
      },
    }).catch(() => undefined);
    const webhookDelivery = this.webhookBroker.dispatchOrSimulate(req.user.tenantId, {
      eventType: 'portal.excuse_submitted',
      summary: `${parsed.data.studentNameEn} · ${parsed.data.type} (${parsed.data.targetDate})`,
      forceFail: false,
      data: {
        excuseId: excuse.id,
        studentId: excuse.studentId,
        type: excuse.type,
        targetDate: excuse.targetDate,
      },
    });
    return { excuse, whatsappAlert, webhookDelivery };
  }

  @Post('portal/excuses/:id/review')
  @SetMetadata(PERMISSIONS_KEY, ['academics.manage'])
  async reviewPortalExcuse(@Param('id') id: string, @Body() body: unknown, @Req() req: AuthedRequest) {
    const parsed = ReviewPortalExcuseSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    const updated = this.portalBroker.reviewExcuse(
      req.user.tenantId,
      id,
      parsed.data.decision,
      parsed.data.reviewerNote
    );
    if (!updated) throw new NotFoundException('Portal excuse request not found.');
    const recipientRef = `guardian:${updated.guardianId || updated.studentId}`;
    const bodyPreview = `Excuse ${updated.status} for ${updated.studentNameEn} (${updated.targetDate}).`;
    const whatsappAlert = await this.messaging.sendTemplateMessage({
      tenantId: req.user.tenantId,
      branchId: req.activeBranchId,
      channel: 'whatsapp',
      templateCode: 'attendance_excuse_reviewed',
      recipientRef,
      bodyPreview,
      triggerEvent: 'portal.excuse_reviewed',
    });
    this.whatsappBroker.record(req.user.tenantId, {
      templateCode: 'attendance_excuse_reviewed',
      recipientLabel: recipientRef,
      bodyPreview,
      status: whatsappAlert.deliveryStatus,
      providerMode: whatsappAlert.providerMode,
      externalMessageId: whatsappAlert.externalMessageId,
      lastError: whatsappAlert.errorMessage,
      triggerEvent: 'portal.excuse_reviewed',
    });
    await this.prisma.messageDispatchLog.create({
      data: {
        tenantId: req.user.tenantId,
        branchId: req.activeBranchId,
        channel: 'whatsapp',
        templateCode: 'attendance_excuse_reviewed',
        recipientRef,
        providerMode: whatsappAlert.providerMode,
        deliveryStatus: whatsappAlert.deliveryStatus,
        payloadSummary: bodyPreview,
      },
    }).catch(() => undefined);
    const webhookDelivery = this.webhookBroker.dispatchOrSimulate(req.user.tenantId, {
      eventType: 'portal.excuse_reviewed',
      summary: `Excuse ${updated.status} for ${updated.studentNameEn} (${updated.targetDate})`,
      forceFail: false,
      data: { excuseId: updated.id, status: updated.status, studentId: updated.studentId },
    });
    return { excuse: updated, whatsappAlert, webhookDelivery };
  }

  @Post('portal/homework/:id/toggle')
  togglePortalHomework(@Param('id') id: string, @Req() req: AuthedRequest) {
    const updated = this.portalBroker.toggleHomework(req.user.tenantId, id);
    if (!updated) throw new NotFoundException('Portal homework assignment not found.');
    return updated;
  }

  @Post('portal/announcements/:id/acknowledge')
  acknowledgePortalAnnouncement(@Param('id') announcementId: string, @Req() req: AuthedRequest) {
    const ack = this.portalBroker.acknowledgeAnnouncement(req.user.tenantId, announcementId);
    const webhookDelivery = this.webhookBroker.dispatchOrSimulate(req.user.tenantId, {
      eventType: 'announcement.reminder',
      summary: `Portal acknowledgment logged for ${announcementId}`,
      forceFail: false,
      data: { announcementId, userId: req.user.sub, acknowledgedAt: ack.acknowledgedAt },
    });
    return { ...ack, webhookDelivery };
  }

  @Post('portal/payment-events')
  async recordPortalPaymentEvent(@Body() body: unknown, @Req() req: AuthedRequest) {
    const parsed = PortalPaymentEventSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    const recipientRef = parsed.data.guardianPhone || parsed.data.studentNameEn;
    const bodyPreview = `Payment ${parsed.data.amount} ${parsed.data.currency} received for ${parsed.data.invoiceNo} (${parsed.data.method}).`;
    const whatsappAlert = await this.messaging.sendTemplateMessage({
      tenantId: req.user.tenantId,
      branchId: req.activeBranchId,
      channel: 'whatsapp',
      templateCode: 'tuition_payment_receipt',
      recipientRef,
      bodyPreview,
      triggerEvent: 'finance.payment_received',
    });
    this.whatsappBroker.record(req.user.tenantId, {
      templateCode: 'tuition_payment_receipt',
      recipientLabel: recipientRef,
      bodyPreview,
      status: whatsappAlert.deliveryStatus,
      providerMode: whatsappAlert.providerMode,
      externalMessageId: whatsappAlert.externalMessageId,
      lastError: whatsappAlert.errorMessage,
      triggerEvent: 'finance.payment_received',
    });
    await this.prisma.messageDispatchLog.create({
      data: {
        tenantId: req.user.tenantId,
        branchId: req.activeBranchId,
        channel: 'whatsapp',
        templateCode: 'tuition_payment_receipt',
        recipientRef,
        providerMode: whatsappAlert.providerMode,
        deliveryStatus: whatsappAlert.deliveryStatus,
        payloadSummary: bodyPreview,
      },
    }).catch(() => undefined);
    const webhookDelivery = this.webhookBroker.dispatchOrSimulate(req.user.tenantId, {
      eventType: 'finance.invoice_posted',
      summary: `${parsed.data.invoiceNo} · ${parsed.data.amount} ${parsed.data.currency} Portal Payment (${parsed.data.method})`,
      forceFail: false,
      data: parsed.data,
    });
    return { whatsappAlert, webhookDelivery };
  }

  @Get('health/oneroster-meta')
  getOneRosterMeta(@Query('sample') sample?: string) {
    return {
      spec: '1EdTech OneRoster v1.2',
      rosteringBasePath: '/api/v1/ims/oneroster/rostering/v1p2',
      gradebookBasePath: '/api/v1/ims/oneroster/gradebook/v1p2',
      tokenEndpoint: '/api/v1/oauth/token',
      sample: sample || null,
    };
  }
}
