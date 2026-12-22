'use client';

import * as React from 'react';
import {
  AlertCircle,
  Camera,
  Check,
  ImagePlus,
  RefreshCw,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  AVATAR_BACKDROP_PRESETS,
  AVATAR_HAIR_COLORS,
  AVATAR_HEAD_STYLES,
  AVATAR_SKIN_TONES,
  AVATAR_UNIFORM_PRESETS,
  buildAvatarSeedConfig,
  getStudentInitials,
  isSafeProfilePhotoUrl,
  processProfilePhotoFile,
  renderAvatarToDataUrl,
  type AvatarGeneratorConfig,
  type AvatarStyle,
  type ProfilePhotoErrorCode,
} from '@manara/domain';
import {
  Button,
  Dialog,
  DialogContent,
  Label,
  Switch,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/components/ui/primitives';
import { cn } from '@/lib/utils';
import { StudentAvatar } from './student-avatar';

function getPhotoErrorText(code: ProfilePhotoErrorCode, isAr: boolean): string {
  switch (code) {
    case 'empty':
      return isAr ? 'الملف المحدد فارغ.' : 'The selected file is empty.';
    case 'too_large':
      return isAr ? 'حجم الصورة يتجاوز الحد الأقصى (5 م.ب).' : 'Image exceeds the 5 MB size limit.';
    case 'invalid_type':
      return isAr
        ? 'صيغة الملف غير مدعومة. المسموح: JPG أو PNG أو WEBP فقط.'
        : 'Unsupported file type. Allowed formats: JPG, PNG, or WEBP only.';
    case 'invalid_extension':
      return isAr
        ? 'امتداد الملف غير مسموح. استخدم .jpg أو .png أو .webp.'
        : 'Unsupported file extension. Please use .jpg, .png, or .webp.';
    case 'decode_failed':
      return isAr ? 'تعذر قراءة ملف الصورة. جرب صورة أخرى.' : 'Could not read image file. Please try another photo.';
  }
}

export interface StudentPhotoEditorDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  studentName: string;
  gender?: 'male' | 'female';
  currentPhotoUrl?: string;
  language: 'ar' | 'en';
  onSave: (photoUrl: string | undefined) => void | Promise<void>;
}

export function StudentPhotoEditorDialog({
  open,
  onOpenChange,
  studentName,
  gender = 'male',
  currentPhotoUrl,
  language,
  onSave,
}: StudentPhotoEditorDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title={language === 'ar' ? 'الصورة الشخصية للطالب' : 'Student Profile Photo'}
        description={
          language === 'ar'
            ? 'ارفع صورة حقيقية أو أنشئ صورة رمزية مؤسسية جاهزة للبطاقة والملف.'
            : 'Upload a portrait photo or generate a studio-quality avatar for profiles and ID cards.'
        }
        className="max-w-2xl"
      >
        {open ? (
          <StudentPhotoEditorInner
            key={`${studentName}:${gender}:${currentPhotoUrl ? 'has' : 'empty'}`}
            studentName={studentName}
            gender={gender}
            currentPhotoUrl={currentPhotoUrl}
            language={language}
            onClose={() => onOpenChange(false)}
            onSave={onSave}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function StudentPhotoEditorInner({
  studentName,
  gender,
  currentPhotoUrl,
  language,
  onClose,
  onSave,
}: {
  studentName: string;
  gender: 'male' | 'female';
  currentPhotoUrl?: string;
  language: 'ar' | 'en';
  onClose: () => void;
  onSave: (photoUrl: string | undefined) => void | Promise<void>;
}) {
  const isAr = language === 'ar';
  const [activeTab, setActiveTab] = React.useState<'upload' | 'generate'>('upload');
  const [seedCounter, setSeedCounter] = React.useState(0);
  const [uploadedUrl, setUploadedUrl] = React.useState<string | undefined>(() =>
    currentPhotoUrl && isSafeProfilePhotoUrl(currentPhotoUrl) ? currentPhotoUrl : undefined
  );
  const [uploadError, setUploadError] = React.useState<string | null>(null);
  const [processing, setProcessing] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [isDragging, setIsDragging] = React.useState(false);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  const [avatarConfig, setAvatarConfig] = React.useState<AvatarGeneratorConfig>(() =>
    buildAvatarSeedConfig(studentName || 'Student', gender, 0, 'portrait')
  );

  // Sync display name into monogram generator if name changed
  const effectiveConfig = React.useMemo<AvatarGeneratorConfig>(
    () => ({ ...avatarConfig, name: studentName || (isAr ? 'طالب' : 'Student') }),
    [avatarConfig, isAr, studentName]
  );

  const generatedPreviewUrl = React.useMemo(
    () => renderAvatarToDataUrl(effectiveConfig, 512),
    [effectiveConfig]
  );

  const activeBackdrop = React.useMemo(
    () =>
      AVATAR_BACKDROP_PRESETS.find((b) => b.id === effectiveConfig.backdropId) ??
      AVATAR_BACKDROP_PRESETS[0],
    [effectiveConfig.backdropId]
  );

  const handleFileSelected = async (file: File | undefined | null) => {
    if (!file) return;
    setUploadError(null);
    setProcessing(true);
    try {
      const result = await processProfilePhotoFile(file, 512);
      if (result.error || !result.dataUrl) {
        setUploadError(getPhotoErrorText(result.error || 'decode_failed', isAr));
        return;
      }
      setUploadedUrl(result.dataUrl);
    } finally {
      setProcessing(false);
    }
  };

  const handleRandomize = () => {
    const nextSeed = seedCounter + 1;
    setSeedCounter(nextSeed);
    setAvatarConfig(
      buildAvatarSeedConfig(studentName || 'Student', gender, nextSeed, avatarConfig.style)
    );
  };

  const handleStyleChange = (style: AvatarStyle) => {
    setAvatarConfig((prev) => ({ ...prev, style }));
  };

  const handleApply = async () => {
    setSaving(true);
    try {
      if (activeTab === 'upload') {
        if (!uploadedUrl) {
          setUploadError(
            isAr
              ? 'يرجى اختيار صورة أولاً أو الانتقال لتبويب توليد الصورة الرمزية.'
              : 'Please select a photo first, or switch to Generate Avatar.'
          );
          return;
        }
        await onSave(uploadedUrl);
      } else {
        const rendered = renderAvatarToDataUrl(effectiveConfig, 512);
        if (rendered && isSafeProfilePhotoUrl(rendered)) {
          await onSave(rendered);
        } else {
          // Graceful non-canvas fallback (e.g., headless jsdom environments without 2D canvas)
          setUploadError(
            isAr
              ? 'تعذر إنشاء الصورة في هذا المتصفح، يرجى رفع صورة بدلاً من ذلك.'
              : 'Avatar rendering is unavailable in this browser; please upload a photo instead.'
          );
          return;
        }
      }
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleRemove = async () => {
    setSaving(true);
    try {
      await onSave(undefined);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const hairColorsForHead =
    avatarConfig.headStyle === 'hijab'
      ? AVATAR_HAIR_COLORS.slice(3)
      : AVATAR_HAIR_COLORS.slice(0, 3);

  return (
    <div className="space-y-4">
      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as 'upload' | 'generate')}>
        <TabsList className="w-full sm:w-auto">
          <TabsTrigger value="upload" className="flex-1 sm:flex-initial inline-flex flex-row items-center justify-center gap-1.5 whitespace-nowrap">
            <Upload className="h-3.5 w-3.5 shrink-0" />
            <span>{isAr ? 'رفع صورة' : 'Upload Photo'}</span>
          </TabsTrigger>
          <TabsTrigger value="generate" className="flex-1 sm:flex-initial inline-flex flex-row items-center justify-center gap-1.5 whitespace-nowrap">
            <Sparkles className="h-3.5 w-3.5 shrink-0" />
            <span>{isAr ? 'توليد صورة رمزية' : 'Generate Avatar'}</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="upload" className="space-y-4 pt-2">
          <div className="flex flex-col sm:flex-row items-center gap-5">
            <StudentAvatar
              name={studentName || 'ST'}
              photoUrl={uploadedUrl}
              size="2xl"
              className="h-32 w-32 rounded-xl border-2 border-border"
            />
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                void handleFileSelected(e.dataTransfer.files?.[0]);
              }}
              className={cn(
                'flex-1 w-full rounded-xl border border-dashed p-5 text-center space-y-3 transition-colors',
                isDragging ? 'border-primary bg-primary/5' : 'border-border bg-muted/20'
              )}
            >
              <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground">
                <ImagePlus className="h-5 w-5" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-medium text-foreground">
                  {isAr ? 'اسحب الصورة وأفلتها هنا أو اختر من جهازك' : 'Drag & drop a photo here, or browse from your device'}
                </p>
                <p className="text-xs text-muted-foreground">
                  {isAr
                    ? 'الصيغ المدعومة: JPG, PNG, WEBP · بحد أقصى 5 م.ب · تُقص تلقائياً لمربع 512×512'
                    : 'Supported: JPG, PNG, WEBP · Max 5 MB · Automatically cropped to 512×512 square'}
                </p>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                className="sr-only"
                aria-label={isAr ? 'اختيار صورة الطالب للرفع' : 'Select student photo to upload'}
                onChange={(e) => {
                  void handleFileSelected(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="min-h-[40px]"
                disabled={processing}
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload className="h-3.5 w-3.5" />
                <span>
                  {processing
                    ? (isAr ? 'جارٍ معالجة الصورة…' : 'Processing photo…')
                    : (isAr ? 'اختيار صورة' : 'Choose Image')}
                </span>
              </Button>
            </div>
          </div>

          {uploadError ? (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-lg border border-[var(--danger)]/40 bg-[var(--danger)]/5 px-3.5 py-2.5 text-xs text-[var(--danger)]"
            >
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{uploadError}</span>
            </div>
          ) : null}
        </TabsContent>

        <TabsContent value="generate" className="space-y-4 pt-2">
          <div className="grid grid-cols-1 sm:grid-cols-[176px_1fr] gap-5 items-start">
            {/* Live Avatar Preview */}
            <div className="flex flex-col items-center gap-3">
              <div
                className="h-40 w-40 rounded-xl border border-border overflow-hidden flex items-center justify-center"
                style={
                  generatedPreviewUrl
                    ? undefined
                    : {
                        background: `linear-gradient(135deg, ${activeBackdrop.startHex}, ${activeBackdrop.endHex})`,
                        color: activeBackdrop.textHex,
                      }
                }
                data-testid="avatar-generator-preview"
              >
                {generatedPreviewUrl ? (
                  <img
                    src={generatedPreviewUrl}
                    alt={studentName || (isAr ? 'معاينة الصورة الرمزية' : 'Generated avatar preview')}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span className="text-4xl font-semibold select-none">
                    {getStudentInitials(studentName, 'ST')}
                  </span>
                )}
              </div>

              <Button
                type="button"
                variant="outline"
                size="sm"
                className="w-full min-h-[38px]"
                onClick={handleRandomize}
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>{isAr ? 'تنويع تلقائي' : 'Randomize'}</span>
              </Button>
            </div>

            {/* Customization Controls */}
            <div className="space-y-4">
              {/* Style Mode */}
              <div className="space-y-1.5">
                <Label>{isAr ? 'النمط' : 'Avatar Style'}</Label>
                <div className="grid grid-cols-2 gap-2">
                  {(['portrait', 'monogram'] as const).map((style) => {
                    const active = avatarConfig.style === style;
                    return (
                      <button
                        key={style}
                        type="button"
                        onClick={() => handleStyleChange(style)}
                        className={cn(
                          'flex items-center justify-center gap-2 rounded-md border px-3 py-2 text-xs font-medium min-h-[40px] transition-colors cursor-pointer',
                          active
                            ? 'border-primary bg-primary/5 text-primary'
                            : 'border-border bg-card text-muted-foreground hover:text-foreground'
                        )}
                      >
                        {active ? <Check className="h-3.5 w-3.5" /> : null}
                        <span>
                          {style === 'portrait'
                            ? (isAr ? 'بورتريه مدرسي' : 'Studio Portrait')
                            : (isAr ? 'الأحرف الأولى' : 'Monogram Initials')}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Backdrop Palette */}
              <div className="space-y-1.5">
                <Label>{isAr ? 'لون الخلفية' : 'Backdrop Color'}</Label>
                <div className="flex flex-wrap items-center gap-2">
                  {AVATAR_BACKDROP_PRESETS.map((preset) => {
                    const selected = avatarConfig.backdropId === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        aria-label={isAr ? preset.labelAr : preset.labelEn}
                        title={isAr ? preset.labelAr : preset.labelEn}
                        onClick={() => setAvatarConfig((prev) => ({ ...prev, backdropId: preset.id }))}
                        className={cn(
                          'h-8 w-8 rounded-md border transition-transform cursor-pointer flex items-center justify-center',
                          selected ? 'border-foreground ring-2 ring-primary/40 scale-105' : 'border-border'
                        )}
                        style={{ background: `linear-gradient(135deg, ${preset.startHex}, ${preset.endHex})` }}
                      >
                        {selected ? <Check className="h-3.5 w-3.5 text-white" /> : null}
                      </button>
                    );
                  })}
                </div>
              </div>

              {avatarConfig.style === 'portrait' ? (
                <>
                  {/* Skin Tone */}
                  <div className="space-y-1.5">
                    <Label>{isAr ? 'درجة البشرة' : 'Skin Tone'}</Label>
                    <div className="flex flex-wrap items-center gap-2">
                      {AVATAR_SKIN_TONES.map((tone) => {
                        const selected = avatarConfig.skinToneId === tone.id;
                        return (
                          <button
                            key={tone.id}
                            type="button"
                            aria-label={isAr ? tone.labelAr : tone.labelEn}
                            title={isAr ? tone.labelAr : tone.labelEn}
                            onClick={() => setAvatarConfig((prev) => ({ ...prev, skinToneId: tone.id }))}
                            className={cn(
                              'h-8 w-8 rounded-md border transition-transform cursor-pointer flex items-center justify-center',
                              selected ? 'border-foreground ring-2 ring-primary/40 scale-105' : 'border-border'
                            )}
                            style={{ backgroundColor: tone.hex }}
                          >
                            {selected ? (
                              <Check
                                className={cn(
                                  'h-3.5 w-3.5',
                                  tone.id === 'bronze' || tone.id === 'umber'
                                    ? 'text-white'
                                    : 'text-slate-900'
                                )}
                              />
                            ) : null}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Head Style */}
                  <div className="space-y-1.5">
                    <Label>{isAr ? 'تصفيفة الشعر / الحجاب' : 'Hair / Headwear'}</Label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {AVATAR_HEAD_STYLES.map((style) => {
                        const selected = avatarConfig.headStyle === style.id;
                        return (
                          <button
                            key={style.id}
                            type="button"
                            onClick={() =>
                              setAvatarConfig((prev) => ({
                                ...prev,
                                headStyle: style.id,
                                hairColorId:
                                  style.id === 'hijab' && !AVATAR_HAIR_COLORS.slice(3).some((c) => c.id === prev.hairColorId)
                                    ? AVATAR_HAIR_COLORS[3].id
                                    : style.id !== 'hijab' && !AVATAR_HAIR_COLORS.slice(0, 3).some((c) => c.id === prev.hairColorId)
                                      ? AVATAR_HAIR_COLORS[0].id
                                      : prev.hairColorId,
                              }))
                            }
                            className={cn(
                              'rounded-md border px-2 py-1.5 text-[11px] font-medium truncate transition-colors cursor-pointer min-h-[34px]',
                              selected
                                ? 'border-primary bg-primary/5 text-primary'
                                : 'border-border bg-card text-muted-foreground hover:text-foreground'
                            )}
                          >
                            {isAr ? style.labelAr : style.labelEn}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Hair/Scarf Color + Uniform */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div className="space-y-1.5">
                      <Label>{avatarConfig.headStyle === 'hijab' ? (isAr ? 'لون الحجاب' : 'Scarf Color') : (isAr ? 'لون الشعر' : 'Hair Color')}</Label>
                      <div className="flex flex-wrap items-center gap-2">
                        {hairColorsForHead.map((hc) => {
                          const selected = avatarConfig.hairColorId === hc.id;
                          return (
                            <button
                              key={hc.id}
                              type="button"
                              aria-label={isAr ? hc.labelAr : hc.labelEn}
                              onClick={() => setAvatarConfig((prev) => ({ ...prev, hairColorId: hc.id }))}
                              className={cn(
                                'h-7 w-7 rounded-md border transition-transform cursor-pointer flex items-center justify-center',
                                selected ? 'border-foreground ring-2 ring-primary/40 scale-105' : 'border-border'
                              )}
                              style={{ backgroundColor: hc.hex }}
                            >
                              {selected ? <Check className="h-3 w-3 text-white" /> : null}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <Label>{isAr ? 'الزي المدرسي' : 'Uniform'}</Label>
                      <div className="flex flex-wrap items-center gap-2">
                        {AVATAR_UNIFORM_PRESETS.map((uni) => {
                          const selected = avatarConfig.uniformId === uni.id;
                          return (
                            <button
                              key={uni.id}
                              type="button"
                              aria-label={isAr ? uni.labelAr : uni.labelEn}
                              title={isAr ? uni.labelAr : uni.labelEn}
                              onClick={() => setAvatarConfig((prev) => ({ ...prev, uniformId: uni.id }))}
                              className={cn(
                                'h-7 w-7 rounded-md border transition-transform cursor-pointer flex items-center justify-center',
                                selected ? 'border-foreground ring-2 ring-primary/40 scale-105' : 'border-border'
                              )}
                              style={{ backgroundColor: uni.primaryHex }}
                            >
                              {selected ? (
                                <Check
                                  className={cn(
                                    'h-3 w-3',
                                    uni.id === 'white_thobe' ? 'text-slate-900' : 'text-white'
                                  )}
                                />
                              ) : null}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Glasses toggle */}
                  <div className="flex items-center justify-between rounded-md border border-border bg-muted/20 px-3 py-2">
                    <span className="text-xs font-medium text-foreground">
                      {isAr ? 'إضافة نظارة طبية' : 'Include Glasses'}
                    </span>
                    <Switch
                      checked={avatarConfig.glasses}
                      onCheckedChange={(checked) => setAvatarConfig((prev) => ({ ...prev, glasses: checked }))}
                      aria-label={isAr ? 'إضافة نظارة طبية' : 'Include glasses'}
                    />
                  </div>
                </>
              ) : null}
            </div>
          </div>

          {uploadError ? (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-lg border border-[var(--danger)]/40 bg-[var(--danger)]/5 px-3.5 py-2.5 text-xs text-[var(--danger)]"
            >
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{uploadError}</span>
            </div>
          ) : null}
        </TabsContent>
      </Tabs>

      {/* Dialog Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
        <div>
          {currentPhotoUrl ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-destructive hover:text-destructive"
              disabled={saving}
              onClick={() => void handleRemove()}
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>{isAr ? 'إزالة الصورة الحالية' : 'Remove Current'}</span>
            </Button>
          ) : null}
        </div>
        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={saving}>
            {isAr ? 'إلغاء' : 'Cancel'}
          </Button>
          <Button type="button" size="sm" onClick={() => void handleApply()} disabled={saving || processing}>
            <Check className="h-3.5 w-3.5" />
            <span>
              {activeTab === 'upload'
                ? (isAr ? 'اعتماد الصورة' : 'Use Photo')
                : (isAr ? 'اعتماد الصورة الرمزية' : 'Use Avatar')}
            </span>
          </Button>
        </div>
      </div>
    </div>
  );
}

export interface StudentPhotoFieldProps {
  name: string;
  gender?: 'male' | 'female';
  photoUrl?: string;
  language: 'ar' | 'en';
  onChange: (photoUrl: string | undefined) => void;
  className?: string;
}

export function StudentPhotoField({
  name,
  gender = 'male',
  photoUrl,
  language,
  onChange,
  className,
}: StudentPhotoFieldProps) {
  const isAr = language === 'ar';
  const [editorOpen, setEditorOpen] = React.useState(false);

  return (
    <div
      className={cn(
        'flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-muted/20 p-3.5',
        className
      )}
    >
      <div className="flex items-center gap-3.5 min-w-0">
        <StudentAvatar name={name || 'ST'} photoUrl={photoUrl} size="xl" />
        <div className="min-w-0 space-y-0.5">
          <div className="text-sm font-medium text-foreground">
            {isAr ? 'الصورة الشخصية للطالب' : 'Student Profile Photo'}
          </div>
          <p className="text-xs text-muted-foreground">
            {photoUrl
              ? (isAr
                  ? 'تم إرفاق صورة شخصية ستظهر في ملف 360 والبطاقة المدرسية.'
                  : 'Photo attached — shown in Student 360 and ID cards.')
              : (isAr
                  ? 'ارفع صورة أو أنشئ صورة رمزية مؤسسية (اختياري).'
                  : 'Upload a portrait or generate an avatar (optional).')}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <Button type="button" variant="outline" size="sm" onClick={() => setEditorOpen(true)}>
          <Camera className="h-3.5 w-3.5" />
          <span>
            {photoUrl
              ? (isAr ? 'تغيير الصورة' : 'Change Photo')
              : (isAr ? 'رفع / توليد صورة' : 'Upload / Generate')}
          </span>
        </Button>
        {photoUrl ? (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-8 w-8 text-destructive"
            aria-label={isAr ? 'إزالة الصورة الشخصية' : 'Remove student photo'}
            onClick={() => onChange(undefined)}
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        ) : null}
      </div>

      <StudentPhotoEditorDialog
        open={editorOpen}
        onOpenChange={setEditorOpen}
        studentName={name}
        gender={gender}
        currentPhotoUrl={photoUrl}
        language={language}
        onSave={onChange}
      />
    </div>
  );
}
