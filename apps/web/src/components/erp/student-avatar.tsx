'use client';

import * as React from 'react';
import { getStudentInitials, isSafeProfilePhotoUrl } from '@manara/domain';
import { cn } from '@/lib/utils';

type AvatarSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl';

const SIZE_CLASSES: Record<AvatarSize, string> = {
  xs: 'h-7 w-7 text-[11px] rounded-md',
  sm: 'h-9 w-9 text-xs rounded-md',
  md: 'h-11 w-11 text-sm rounded-lg',
  lg: 'h-14 w-14 text-base rounded-lg',
  xl: 'h-16 w-16 text-lg rounded-lg',
  '2xl': 'h-24 w-24 text-2xl rounded-xl',
};

export interface StudentAvatarProps {
  name: string;
  photoUrl?: string | null;
  size?: AvatarSize;
  alt?: string;
  className?: string;
}

export function StudentAvatar({
  name,
  photoUrl,
  size = 'md',
  alt,
  className,
}: StudentAvatarProps) {
  const [failedUrl, setFailedUrl] = React.useState<string | null>(null);
  const safeUrl =
    photoUrl && isSafeProfilePhotoUrl(photoUrl) && failedUrl !== photoUrl
      ? photoUrl.trim()
      : null;
  const initials = getStudentInitials(name, 'ST');

  return (
    <div
      className={cn(
        'relative inline-flex shrink-0 items-center justify-center overflow-hidden border border-border bg-primary/10 font-semibold text-primary select-none',
        SIZE_CLASSES[size],
        className
      )}
    >
      {safeUrl ? (
        <img
          src={safeUrl}
          alt={alt || name}
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover"
          onError={() => setFailedUrl(safeUrl)}
        />
      ) : (
        <span aria-hidden="true" className="leading-none">
          {initials}
        </span>
      )}
    </div>
  );
}
