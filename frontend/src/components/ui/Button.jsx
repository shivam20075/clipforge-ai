const sizes = { sm: 'h-9 px-4 text-sm', md: 'h-11 px-5 text-sm', lg: 'h-13 px-7 text-base' }

export default function Button({ variant = 'primary', size = 'md', className = '', ...props }) {
  return (
    <button type="button" {...props}
      className={`inline-flex items-center justify-center gap-2 rounded-xl font-medium whitespace-nowrap ${variant === 'primary' ? 'btn-primary' : 'btn-ghost'} ${sizes[size]} ${className}`} />
  )
}
