import { register } from '../auth/auth.service';
import AuthForm from './AuthForm';

interface RegisterFormProps {
  onSuccess: () => void;
}

export default function RegisterForm({
  onSuccess,
}: RegisterFormProps) {
  return (
    <AuthForm
      mode="register"
      onSubmit={register}
      onSuccess={onSuccess}
    />
  );
}