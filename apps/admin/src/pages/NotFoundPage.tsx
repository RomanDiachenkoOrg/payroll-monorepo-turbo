import { Link } from "react-router-dom";

export function NotFoundPage() {
  return (
    <div className="pr-empty">
      <strong>Page not found</strong>
      <p>
        <Link to="/dashboard">Back to the dashboard</Link>
      </p>
    </div>
  );
}
