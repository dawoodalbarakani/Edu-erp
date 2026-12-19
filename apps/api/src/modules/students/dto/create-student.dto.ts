import { StudentGender, StudentStatus } from '@edu-erp/database';
import { IsDateString, IsEmail, IsEnum, IsNumber, IsOptional, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';

export class CreateStudentDto {
  @IsString() @MinLength(1) @MaxLength(40)
  studentNo!: string;

  @IsString() @MinLength(1) @MaxLength(160)
  nameEn!: string;

  @IsString() @MinLength(1) @MaxLength(160)
  nameAr!: string;

  @IsString() @MinLength(1) @MaxLength(40)
  gradeLevel!: string;

  @IsString() @MinLength(1) @MaxLength(20)
  section!: string;

  @IsString() @MinLength(1)
  branchId!: string;

  @IsOptional() @IsString() @MaxLength(160)
  guardianNameEn?: string;

  @IsOptional() @IsString() @MaxLength(160)
  guardianNameAr?: string;

  @IsOptional() @IsString() @MaxLength(30)
  guardianPhone?: string;

  @IsOptional() @IsEmail() @MaxLength(180)
  guardianEmail?: string;

  @IsOptional() @IsEnum(StudentGender)
  gender?: StudentGender;

  @IsOptional() @IsDateString()
  dateOfBirth?: string;

  @IsOptional() @IsDateString()
  enrolledAt?: string;

  @IsOptional() @IsEnum(StudentStatus)
  status?: StudentStatus;

  @IsOptional() @IsNumber() @Min(0) @Max(100)
  gpa?: number;

  @IsOptional() @IsNumber() @Min(0) @Max(100)
  attendanceRate?: number;
}
