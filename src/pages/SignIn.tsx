import { VelaLogo } from '../components/brand/VelaMark';
import { SKIES, waveSvg } from '../components/smart-forms/conversation/SkyVoyage';
import { dayPart } from '../components/smart-forms/conversation/companion';
import { useEffect, useState } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Auth } from '@supabase/auth-ui-react';
import { ThemeSupa } from '@supabase/auth-ui-shared';
import type { SupabaseClient } from '@supabase/supabase-js';
import { loadSupabase } from '../lib/loadSupabase';
import LoadingSpinner from '../components/LoadingSpinner';
import { useAuthContext } from '../context/AuthContext';
import { useOptionalTheme } from '../context/ThemeContext';
import { Box, Flex } from '@radix-ui/themes';
import { colors, radii, shadows, typography } from '../theme/tokens';
import ThemeToggleButton from '../components/design-system/ThemeToggleButton';

export default function SignIn() {
  const { t } = useTranslation();
  const { session } = useAuthContext();
  const resolvedTheme = useOptionalTheme()?.resolvedTheme ?? 'light';
  const isDark = resolvedTheme === 'dark';
  const navigate = useNavigate();
  const location = useLocation();
  const fromLoc = (location.state as { from?: Location })?.from;
  const from =
    fromLoc?.pathname && fromLoc.pathname.startsWith('/') && !fromLoc.pathname.startsWith('//')
      ? `${fromLoc.pathname}${fromLoc.search ?? ''}${fromLoc.hash ?? ''}`
      : '/dashboard';
  const [supabase, setSupabase] = useState<SupabaseClient | null>(null);

  useEffect(() => {
    let active = true;
    void loadSupabase().then((client) => active && setSupabase(client));
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (session) navigate(from, { replace: true });
  }, [session, navigate, from]);

  const part = dayPart(new Date());
  const skyKey = isDark ? 'night' : part === 'dawn' ? 'dawn' : 'day';
  return (
    <Flex
      direction="column"
      // Light mode always stays on a light sky even at night; dark mode uses the night sky.
      style={{ minHeight: '100dvh', paddingTop: 'env(safe-area-inset-top, 0px)', position: 'relative', overflow: 'hidden', background: SKIES[skyKey].sky }}
    >
      <div aria-hidden="true" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: '18vh', background: SKIES[skyKey].sea }}>
        <div className="vs-wave" style={{ position: 'absolute', left: 0, right: 0, top: -7, height: 8, backgroundImage: waveSvg(SKIES[skyKey].sea), backgroundRepeat: 'repeat-x' }} />
      </div>
      <Flex justify="end" style={{ width: '100%', padding: '16px 20px 0' }}>
        <ThemeToggleButton />
      </Flex>
      <Flex justify="center" align="center" style={{ flex: 1, padding: '16px 0 32px', position: 'relative' }}>
      <Box
        className="vela-auth-card"
        style={{
          background: colors.canvas,
          border: `2px solid ${colors.ink}`,
          borderRadius: radii.xl,
          padding: 'clamp(24px, 6vw, 48px)',
          width: '420px',
          maxWidth: '90vw',
          boxShadow: `8px 8px 0px ${colors.ink}`,
        }}
      >
        <div style={{ marginBottom: '32px', textAlign: 'center' }}>
          <h1 style={{ margin: '0 0 6px', display: 'flex', justifyContent: 'center' }} aria-label={t('p2SignIn.appName')}>
            <VelaLogo size={40} alive name={t('p2SignIn.appName')} />
          </h1>
          <div style={{ fontSize: '14px', color: colors['ink-muted'], fontFamily: typography['body-sm'].font }}>
            {t('auth.tagline')}
          </div>
        </div>
        {!supabase ? <LoadingSpinner /> : <Auth
          supabaseClient={supabase}
          // Where the confirmation / reset e-mail sends people back. Without it
          // Supabase falls back to its configured Site URL (it was localhost).
          redirectTo={`${window.location.origin}/dashboard`}
          appearance={{
            theme: ThemeSupa,
            variables: {
              default: {
                colors: {
                  brand: colors.ink,
                  brandAccent: isDark ? '#D6D4C8' : '#1A1A2E',
                  brandButtonText: isDark ? '#0A0A1A' : '#FFFFFF',
                  inputBackground: colors.canvas,
                  inputText: colors.ink,
                  inputBorder: colors.ink,
                  inputBorderFocus: colors['brand-cyan'],
                  inputLabelText: colors.ink,
                  inputPlaceholder: colors['ink-muted'],
                  messageText: colors.ink,
                  anchorTextColor: colors.ink,
                  anchorTextHoverColor: colors['ink-muted'],
                  defaultButtonBackground: colors.ink,
                  defaultButtonBackgroundHover: isDark ? '#D6D4C8' : '#1A1A2E',
                  defaultButtonText: isDark ? '#0A0A1A' : '#FFFFFF',
                },
                radii: {
                  borderRadiusButton: radii.pill,
                  buttonBorderRadius: radii.pill,
                  inputBorderRadius: radii.md,
                },
                fontSizes: { baseButtonSize: '15px' },
                space: {
                  buttonPadding: '12px 24px',
                  inputPadding: '12px 16px',
                },
              },
            },
            style: {
              button: {
                border: `2px solid ${colors.ink}`,
                boxShadow: shadows.button,
                fontFamily: typography.button.font,
                fontWeight: typography.button.weight,
                height: '44px',
              },
              input: {
                border: `2px solid ${colors.ink}`,
                boxShadow: shadows.input,
                fontFamily: typography['body-md'].font,
                height: '48px',
              },
              label: {
                fontFamily: typography['title-sm'].font,
                fontWeight: typography['title-sm'].weight,
              },
              anchor: {
                fontFamily: typography['body-sm'].font,
                color: colors.ink,
              },
            },
          }}
          providers={[]}
          localization={{
            variables: {
              sign_in: {
                email_label: t('auth.signIn.emailLabel'),
                email_input_placeholder: t('auth.signIn.emailPlaceholder'),
                password_label: t('auth.signIn.passwordLabel'),
                password_input_placeholder: t('auth.signIn.passwordPlaceholder'),
                button_label: t('auth.signIn.button'),
                loading_button_label: t('p2SignIn.signInLoading'),
                // Na auth-ui-react, sign_in.link_text aparece na tela de cadastro ("Já tem conta? Entre")
                link_text: t('auth.signUp.linkText'),
              },
              sign_up: {
                email_label: t('auth.signUp.emailLabel'),
                email_input_placeholder: t('auth.signUp.emailPlaceholder'),
                password_label: t('auth.signUp.passwordLabel'),
                password_input_placeholder: t('auth.signUp.passwordPlaceholder'),
                button_label: t('auth.signUp.button'),
                loading_button_label: t('p2SignIn.signUpLoading'),
                confirmation_text: t('p2SignIn.signUpConfirmation'),
                // Na auth-ui-react, sign_up.link_text aparece na tela de login ("Não tem conta? Cadastre-se")
                link_text: t('auth.signIn.linkText'),
              },
              forgotten_password: {
                email_label: t('auth.forgottenPassword.emailLabel'),
                email_input_placeholder: t('auth.forgottenPassword.emailPlaceholder'),
                button_label: t('auth.forgottenPassword.button'),
                loading_button_label: t('p2SignIn.forgotLoading'),
                confirmation_text: t('p2SignIn.forgotConfirmation'),
                // Exibido na tela de login como o link "esqueci minha senha"
                // (é assim que a lib nomeia essa variável, não é sobre a
                // própria tela de recuperação)
                link_text: t('auth.forgottenPassword.linkText'),
              },
              update_password: {
                password_label: t('p2SignIn.updatePassword.password'),
                password_input_placeholder: t('p2SignIn.updatePassword.placeholder'),
                button_label: t('p2SignIn.updatePassword.button'),
                loading_button_label: t('p2SignIn.updatePassword.loading'),
                confirmation_text: t('p2SignIn.updatePassword.confirmation'),
              },
            },
          }}
        />}
        <Flex justify="center" gap="4" wrap="wrap" mt="4" style={{ fontSize: '13px', fontFamily: typography['body-sm'].font }}>
          <Link to="/" style={{ color: colors.ink }}>{t('p2SignIn.backHome')}</Link>
          <Link to="/privacidade" style={{ color: colors.ink }}>{t('p2SignIn.privacy')}</Link>
          <Link to="/termos" style={{ color: colors.ink }}>{t('p2SignIn.terms')}</Link>
        </Flex>
      </Box>
      </Flex>
    </Flex>
  );
}
