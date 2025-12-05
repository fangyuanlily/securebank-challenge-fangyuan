/**
 * Warning Message Component
 * Displays form validation warnings with a user-friendly design
 */

interface WarningMessageProps {
  message?: string;
  show?: boolean;
}

export function WarningMessage({ message, show = true }: WarningMessageProps) {
  if (!show || !message) {
    return null;
  }

  return (
    <div className="mt-2 flex items-start gap-2 rounded-md bg-yellow-50 p-2.5 border border-yellow-200">
      <svg
        className="mt-0.5 h-5 w-5 flex-shrink-0 text-yellow-600"
        fill="none"
        viewBox="0 0 24 24"
        strokeWidth="2"
        stroke="currentColor"
        aria-hidden="true"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z"
        />
      </svg>
      <p className="text-sm font-medium text-yellow-800 leading-relaxed">{message}</p>
    </div>
  );
}

