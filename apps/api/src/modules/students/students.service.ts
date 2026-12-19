import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import type { AccessTokenPayload } from '../../common/guards/access-token.guard';
import { CreateStudentDto } from './dto/create-student.dto';

@Injectable()
export class StudentsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(user: AccessTokenPayload, branchId?: string) {
    const allowedBranchIds = branchId
      ? user.branchIds.filter((id) => id === branchId)
      : user.branchIds;
    if (allowedBranchIds.length === 0) return [];

    return this.prisma.student.findMany({
      where: { organizationId: user.organizationId, branchId: { in: allowedBranchIds } },
      orderBy: [{ createdAt: 'desc' }, { studentNo: 'asc' }],
    });
  }

  async create(user: AccessTokenPayload, dto: CreateStudentDto) {
    if (!user.branchIds.includes(dto.branchId)) {
      throw new ForbiddenException('You do not have access to this branch');
    }
    const branch = await this.prisma.branch.findFirst({
      where: { id: dto.branchId, organizationId: user.organizationId, isActive: true },
      select: { id: true },
    });
    if (!branch) throw new NotFoundException('Branch not found');

    return this.prisma.student.create({
      data: {
        organizationId: user.organizationId,
        branchId: dto.branchId,
        studentNo: dto.studentNo.trim(),
        nameEn: dto.nameEn.trim(),
        nameAr: dto.nameAr.trim(),
        gradeLevel: dto.gradeLevel.trim(),
        section: dto.section.trim(),
        guardianNameEn: dto.guardianNameEn?.trim(),
        guardianNameAr: dto.guardianNameAr?.trim(),
        guardianPhone: dto.guardianPhone?.trim(),
        guardianEmail: dto.guardianEmail?.trim().toLowerCase(),
        gender: dto.gender,
        dateOfBirth: dto.dateOfBirth ? new Date(dto.dateOfBirth) : undefined,
        enrolledAt: dto.enrolledAt ? new Date(dto.enrolledAt) : undefined,
        status: dto.status,
        gpa: dto.gpa,
        attendanceRate: dto.attendanceRate,
      },
    });
  }
}
