import React, { useState } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { colors } from '@/constants/colors';
import { validateEmail } from '@/utils/validation';
import { useAuth } from '@/context/AuthContext';

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const { resetPassword } = useAuth();

  const [email, setEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [linkSent, setLinkSent] = useState(false);
  const [emailError, setEmailError] = useState<string | undefined>(undefined);

  const handleEmailBlur = () => {
    const res = validateEmail(email);
    setEmailError(res.isValid ? undefined : res.error);
  };

  const handleResetPassword = async () => {
    const res = validateEmail(email);
    setEmailError(res.error);

    if (!res.isValid) {
      return;
    }

    setIsLoading(true);

    try {
      const { error } = await resetPassword(email);
      setIsLoading(false);
      if (error) {
        Alert.alert('Reset Failed', error.message || 'Unable to send password reset link.');
      } else {
        setLinkSent(true);
        Alert.alert(
          'Email Sent! ✉️',
          `A password reset link has been sent to "${email}". Please check your inbox and spam folders.`,
          [
            {
              text: 'Back to Sign In',
              onPress: () => router.replace('/(auth)/login'),
            },
          ]
        );
      }
    } catch (err: any) {
      setIsLoading(false);
      Alert.alert('Reset Failed', err.message || 'An unexpected error occurred.');
    }
  };

  const isFormValid = email && !emailError;

  return (
    <View style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.keyboardView}
        >
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {/* Header Area */}
            <View style={styles.header}>
              <View style={styles.logoCircle}>
                <Ionicons name="key-outline" size={40} color={colors.warning} />
              </View>
              <Text style={styles.title}>Reset Password</Text>
              <Text style={styles.subtitle}>
                Enter your email address and we'll send you a link to reset your password.
              </Text>
            </View>

            {/* Input Form Fields */}
            <View style={styles.form}>
              {/* Email Input */}
              <View style={styles.inputGroup}>
                <Text style={styles.label}>Email Address</Text>
                <View style={[styles.inputWrapper, emailError ? styles.inputWrapperError : null]}>
                  <Ionicons name="mail-outline" size={20} color={emailError ? colors.danger : "#64748B"} style={styles.inputIcon} />
                  <TextInput
                    style={styles.input}
                    value={email}
                    onChangeText={(val) => {
                      setEmail(val);
                      if (emailError) setEmailError(undefined);
                    }}
                    onBlur={handleEmailBlur}
                    placeholder="name@example.com"
                    placeholderTextColor="#64748B"
                    autoCapitalize="none"
                    autoComplete="email"
                    keyboardType="email-address"
                    editable={!isLoading && !linkSent}
                  />
                </View>
                {emailError && <Text style={styles.errorText}>{emailError}</Text>}
              </View>

              {/* Action Button */}
              <TouchableOpacity
                style={[
                  styles.primaryButton,
                  isLoading || linkSent || !isFormValid ? styles.buttonDisabled : null,
                  linkSent ? styles.buttonSuccess : null,
                ]}
                onPress={handleResetPassword}
                activeOpacity={0.8}
                disabled={isLoading || linkSent}
              >
                {isLoading ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : linkSent ? (
                  <>
                    <Text style={styles.primaryButtonText}>Link Sent Successfully</Text>
                    <Ionicons name="checkmark" size={18} color="#FFFFFF" style={styles.buttonIconRight} />
                  </>
                ) : (
                  <>
                    <Text style={styles.primaryButtonText}>Send Reset Link</Text>
                    <Ionicons name="paper-plane-outline" size={18} color="#FFFFFF" style={styles.buttonIconRight} />
                  </>
                )}
              </TouchableOpacity>
            </View>

            {/* Footer Navigation */}
            <View style={styles.footer}>
              <TouchableOpacity
                onPress={() => router.replace('/(auth)/login')}
                activeOpacity={0.7}
                disabled={isLoading}
                style={styles.backButton}
              >
                <Ionicons name="arrow-back-outline" size={18} color={colors.primary} style={styles.backIcon} />
                <Text style={styles.backText}>Back to Sign In</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background, // Light background
  },
  safeArea: {
    flex: 1,
  },
  keyboardView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 48,
    paddingBottom: 24,
    justifyContent: 'center',
  },
  header: {
    alignItems: 'center',
    marginBottom: 40,
  },
  logoCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(245, 158, 11, 0.06)', // Soft amber tint
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.15)',
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: colors.textPrimary, // Dark slate text
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 15,
    color: colors.textSecondary, // Muted text
    fontWeight: '500',
    marginTop: 8,
    textAlign: 'center',
    lineHeight: 22,
  },
  form: {
    gap: 20,
    marginBottom: 40,
  },
  inputGroup: {
    gap: 8,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 52,
    backgroundColor: colors.card, // White card inputs
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border, // Light border
    paddingHorizontal: 16,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.02,
    shadowRadius: 4,
    elevation: 1,
  },
  inputIcon: {
    marginRight: 12,
  },
  input: {
    flex: 1,
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: '500',
    height: '100%',
  },
  primaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 52,
    backgroundColor: colors.primary,
    borderRadius: 12,
    marginTop: 10,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 3,
  },
  buttonSuccess: {
    backgroundColor: colors.success,
    shadowColor: colors.success,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  buttonIconRight: {
    marginLeft: 6,
  },
  footer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 8,
  },
  backIcon: {
    marginRight: 6,
  },
  backText: {
    fontSize: 15,
    color: colors.primary,
    fontWeight: '700',
  },
  inputWrapperError: {
    borderColor: colors.danger,
  },
  errorText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.danger,
    marginTop: 2,
    marginLeft: 4,
  },
});
