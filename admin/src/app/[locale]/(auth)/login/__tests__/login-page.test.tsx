import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor } from '@/test/test-utils';
import LoginPage from '../page';

// Mock useAuth
const mockLogin = vi.fn();
vi.mock('@/lib/auth/use-auth', () => ({
  useAuth: () => ({
    login: mockLogin,
    logout: vi.fn(),
    admin: null,
    isAuthenticated: false,
  }),
}));

describe('LoginPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockLogin.mockResolvedValue({ success: true });
  });

  it('renders login form', () => {
    render(<LoginPage />);
    expect(screen.getByText('auth.loginTitle')).toBeInTheDocument();
    expect(screen.getByText('auth.loginDescription')).toBeInTheDocument();
  });

  it('renders email and password fields', () => {
    render(<LoginPage />);
    expect(screen.getByLabelText('auth.email')).toBeInTheDocument();
    expect(screen.getByLabelText('auth.password')).toBeInTheDocument();
  });

  it('renders submit button', () => {
    render(<LoginPage />);
    expect(screen.getByRole('button', { name: 'auth.loginButton' })).toBeInTheDocument();
  });

  it('validates email format', async () => {
    const { user } = render(<LoginPage />);

    await user.type(screen.getByLabelText('auth.email'), 'notanemail');
    await user.type(screen.getByLabelText('auth.password'), 'password');
    await user.click(screen.getByRole('button', { name: 'auth.loginButton' }));

    await waitFor(() => {
      expect(mockLogin).not.toHaveBeenCalled();
    });
  });

  it('validates required password', async () => {
    const { user } = render(<LoginPage />);

    await user.type(screen.getByLabelText('auth.email'), 'admin@test.com');
    await user.click(screen.getByRole('button', { name: 'auth.loginButton' }));

    await waitFor(() => {
      expect(mockLogin).not.toHaveBeenCalled();
    });
  });

  it('calls login on valid submit', async () => {
    const { user } = render(<LoginPage />);

    await user.type(screen.getByLabelText('auth.email'), 'admin@test.com');
    await user.type(screen.getByLabelText('auth.password'), 'password123');
    await user.click(screen.getByRole('button', { name: 'auth.loginButton' }));

    await waitFor(() => {
      expect(mockLogin).toHaveBeenCalledWith('admin@test.com', 'password123');
    });
  });

  it('displays error on failed login', async () => {
    mockLogin.mockResolvedValue({ success: false, error: 'Invalid credentials' });

    const { user } = render(<LoginPage />);

    await user.type(screen.getByLabelText('auth.email'), 'admin@test.com');
    await user.type(screen.getByLabelText('auth.password'), 'wrong');
    await user.click(screen.getByRole('button', { name: 'auth.loginButton' }));

    await waitFor(() => {
      expect(screen.getByText('Invalid credentials')).toBeInTheDocument();
    });
  });
});
