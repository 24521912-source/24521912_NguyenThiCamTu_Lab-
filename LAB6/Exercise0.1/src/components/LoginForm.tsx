import { login } from '../auth/auth.service';
import AuthForm from './AuthForm';

interface LoginFormProps {
  onSuccess: () => void;
}

export default function LoginForm({
  onSuccess,
}: LoginFormProps) {
  return (
    <AuthForm
      mode="login"
      onSubmit={login}
      onSuccess={onSuccess}
    />
  );
}