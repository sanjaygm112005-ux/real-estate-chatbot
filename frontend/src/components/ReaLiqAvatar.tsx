interface ReaLiqAvatarProps {
  size?: 'sm' | 'md' | 'lg'
  className?: string
}

const SIZE_CLASSES: Record<NonNullable<ReaLiqAvatarProps['size']>, string> = {
  sm: 'h-8 w-8',
  md: 'h-9 w-9',
  lg: 'h-16 w-16',
}

export function ReaLiqAvatar({ size = 'sm', className = '' }: ReaLiqAvatarProps) {
  return (
    <img
      src="/realiq-avatar.jpg"
      alt="ReaLiQ AI"
      className={`${SIZE_CLASSES[size]} shrink-0 rounded-full border border-blue-200 bg-white object-cover ${className}`.trim()}
    />
  )
}
