import { SetMetadata } from '@nestjs/common';
import { PERMISSIONS_KEY } from '../guards/auth.guards';

export const RequirePermissions = (...permissions: string[]) => SetMetadata(PERMISSIONS_KEY, permissions);
