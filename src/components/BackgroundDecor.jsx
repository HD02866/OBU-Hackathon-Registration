/**
 * BackgroundDecor — animated cyan/blue glow layer for OBU Tech Builders.
 * Supports "auth" and "default" visual accents.
 */
export default function BackgroundDecor({ type = 'default' }) {
  const isAuth = type === 'auth'

  return (
    <div className="fixed inset-0 overflow-hidden pointer-events-none z-0">
      {/* Top glow */}
      <div
        className={`absolute -top-60 -left-20 w-[780px] h-[780px] rounded-full transition-all duration-700 ${
          isAuth ? 'glow-tr' : 'glow-tl'
        }`}
        style={{
          background: isAuth
            ? 'radial-gradient(circle, rgba(6,182,212,0.20) 0%, rgba(59,130,246,0.12) 50%, transparent 80%)'
            : 'radial-gradient(circle, rgba(14,165,233,0.18) 0%, rgba(59,130,246,0.10) 50%, transparent 80%)',
          filter: 'blur(96px)',
        }}
      />

      {/* Bottom glow */}
      <div
        className="glow-br absolute -bottom-60 -right-20 w-[860px] h-[860px] rounded-full transition-all duration-700"
        style={{
          background: isAuth
            ? 'radial-gradient(circle, rgba(59,130,246,0.18) 0%, rgba(99,102,241,0.10) 50%, transparent 80%)'
            : 'radial-gradient(circle, rgba(6,182,212,0.16) 0%, rgba(99,102,241,0.10) 50%, transparent 80%)',
          filter: 'blur(104px)',
        }}
      />

      {/* Subtle tech grid */}
      <div
        className="absolute inset-0 opacity-[0.03] dark:opacity-[0.05]"
        style={{
          backgroundImage:
            'linear-gradient(rgba(14,165,233,1) 1px, transparent 1px), linear-gradient(90deg, rgba(14,165,233,1) 1px, transparent 1px)',
          backgroundSize: '64px 64px',
        }}
      />
    </div>
  )
}
