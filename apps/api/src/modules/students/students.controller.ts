import { Controller, Get, Post, Query, Body, Req } from '@nestjs/common';
import type { Request } from 'express';
import type { AccessTokenPayload } from '../../common/guards/access-token.guard';
import { CreateStudentDto } from './dto/create-student.dto';
import { StudentsService } from './students.service';

type AuthenticatedRequest = Request & { user: AccessTokenPayload };

@Controller('students')
export class StudentsController {
  constructor(private readonly studentsService: StudentsService) {}

  @Get()
  list(@Req() request: AuthenticatedRequest, @Query('branchId') branchId?: string) {
    return this.studentsService.list(request.user, branchId);
  }

  @Post()
  create(@Req() request: AuthenticatedRequest, @Body() dto: CreateStudentDto) {
    return this.studentsService.create(request.user, dto);
  }
}
