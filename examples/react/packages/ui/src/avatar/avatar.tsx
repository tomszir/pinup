import './avatar.css'

export function Avatar({ name, size = 40 }: { name: string; size?: number }) {
  const initials = name
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
  return (
    <span data-ui="Avatar" className="chirp-avatar" style={{ width: size, height: size }}>
      {initials}
    </span>
  )
}
