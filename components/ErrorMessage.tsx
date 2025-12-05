/**
 * Error Message Component
 * Displays form validation errors with a clean, user-friendly design
 */

interface ErrorMessageProps {
  message?: string;
  show?: boolean;
}

export function ErrorMessage({ message, show = true }: ErrorMessageProps) {
  if (!show || !message) {
    return null;
  }

  return (
    <div className="mt-2 flex items-start gap-2 rounded-md bg-red-50 p-2.5 border border-red-200">
      <svg
        className="mt-0.5 h-5 w-5 flex-shrink-0 text-red-500"
        fill="none"
        viewBox="0 0 24 24"
        strokeWidth="2"
        stroke="currentColor"
        aria-hidden="true"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z"
        />
      </svg>
      <p className="text-sm font-medium text-red-800 leading-relaxed">{message}</p>
    </div>
  );
}

