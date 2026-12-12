import { Navigate, Outlet } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { Spinner } from '../common/UI';

const ProtectedRoute = ({ roles }) => {
  const { user, loading } = useSelector((state) => state.auth);

  if (loading) {
    return <Spinner text="Checking session..." />;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (roles && !roles.includes(user.role)) {
    return <Navigate to="/dashboard" replace />;
  }

  return <Outlet />;
};

export default ProtectedRoute;
