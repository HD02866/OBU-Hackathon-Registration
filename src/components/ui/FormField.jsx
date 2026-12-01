export const inputClass =
  'w-full px-4 py-3 pl-10 rounded-xl border transition-all duration-200 text-sm outline-none ' +
  'bg-white/90 dark:bg-white/5 ' +
  'border-gray-300/80 dark:border-white/15 ' +
  'text-gray-900 dark:text-gray-100 placeholder:text-gray-400 dark:placeholder:text-gray-500 ' +
  'focus:ring-2 focus:ring-cyan-500/30 focus:border-cyan-500 dark:focus:border-cyan-400 ' +
  'disabled:opacity-60 disabled:cursor-not-allowed'

export function FormField({ id, label, icon: Icon, error, hint, children }) {
  return (
    <div>
      {label && (
        <label
          htmlFor={id}
          className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1.5 uppercase tracking-wide"
        >
          {label}
        </label>
      )}
      <div className="relative">
        {Icon && (
          <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 dark:text-gray-500 pointer-events-none">
            <Icon className="w-4 h-4" />
          </div>
        )}
        {children}
      </div>
      {error && (
        <p className="mt-1.5 text-xs font-medium text-red-600 dark:text-red-400" role="alert">
          {error}
        </p>
      )}
      {!error && hint && (
        <p className="mt-1.5 text-xs text-gray-500 dark:text-gray-400">{hint}</p>
      )}
    </div>
  )
}
