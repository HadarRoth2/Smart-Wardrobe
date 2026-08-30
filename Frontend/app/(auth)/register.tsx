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
import { validateEmail, validatePassword, validateConfirmPassword } from '@/utils/validation';
import { useAuth } from '@/context/AuthContext';

export default function RegisterScreen() {
  const router = useRouter();
  const { signUp, user, isLoading: authLoading } = useAuth();

  React.useEffect(() => {
    if (!authLoading && user) {
      router.replace('/(tabs)');
    }
  }, [user, authLoading]);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const [emailError, setEmailError] = useState<string | undefined>(undefined);
  const [passwordError, setPasswordError] = useState<string | undefined>(undefined);
  const [confirmPasswordError, setConfirmPasswordError] = useState<string | undefined>(undefined);
  const [passwordStrength, setPasswordStrength] = useState<'weak' | 'medium' | 'strong'>('weak');

  const handleEmailChange = (val: string) => {
    setEmail(val);
    const res = validateEmail(val);
    setEmailError(res.isValid ? undefined : res.error);
  };

  const handlePasswordChange = (val: string) => {
    setPassword(val);
    const res = validatePassword(val);
    setPasswordError(res.isValid ? undefined : res.error);
    setPasswordStrength(res.strength);
    
    // If confirm password is filled, validate it against new password
    if (confirmPassword) {
      const confirmRes = validateConfirmPassword(val, confirmPassword);
      setConfirmPasswordError(confirmRes.isValid ? undefined : confirmRes.error);
    } else {
      setConfirmPasswordError(undefined);
    }
  };

  const handleConfirmPasswordChange = (val: string) => {
    setConfirmPassword(val);
    const res = validateConfirmPassword(password, val);
    setConfirmPasswordError(res.isValid ? undefined : res.error);
  };

  const handleSignUp = async () => {
    const emailRes = validateEmail(email);
    const passRes = validatePassword(password);
    const confirmRes = validateConfirmPassword(password, confirmPassword);

    setEmailError(emailRes.error);
    setPasswordError(passRes.error);
    setConfirmPasswordError(confirmRes.error);

    if (!emailRes.isValid || !passRes.isValid || !confirmRes.isValid) {
      return;
    }

    setIsLoading(true);

    try {
      const { error, user } = await signUp(email, password);
      setIsLoading(false);
      
      if (error) {
        Alert.alert('Registration Failed', error.message || 'Unable to create account.');
      } else {
        Alert.alert(
          'Account Created! 🎉',
          'Your smart wardrobe account has been successfully created. Welcome aboard!',
          [
            {
              text: 'Let\'s Go',
              onPress: () => router.replace('/(tabs)'),
            },
          ]
        );
      }
    } catch (err: any) {
      setIsLoading(false);
      Alert.alert('Registration Failed', err.message || 'An unexpected error occurred.');
    }
  };

  const isFormValid = 
    email && 
    password && 
    confirmPassword && 
    !emailError && 
    !passwordError && 
    !confirmPasswordError;

  const getStrengthBarWidth = () => {
    if (!password) return '0%';
    if (passwordStrength === 'weak') return '33%';
    if (passwordStrength === 'medium') return '66%';
    return '100%';
  };

  const getStrengthColor = () => {
    if (passwordStrength === 'weak') return colors.danger;
    if (passwordStrength === 'medium') return colors.warning;
    return colors.success;
  };

  const getStrengthLabel = () => {
    if (!password) return '';
    if (passwordStrength === 'weak') return 'Weak Password';
    if (passwordStrength === 'medium') return 'Medium Strength';
    return 'Strong Password';
  };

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
                <Ionicons name="sparkles-outline" size={40} color={colors.secondary} />
              </View>
              <Text style={styles.title}>Create Account</Text>
              <Text style={styles.subtitle}>Start curating your digital closet</Text>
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
                    onChangeText={handleEmailChange}
                    placeholder="name@example.com"
                    placeholderTextColor="#64748B"
                    autoCapitalize="none"
                    autoComplete="email"
                    keyboardType="email-address"
                    editable={!isLoading}
                  />
                </View>
                {emailError && <Text style={styles.errorText}>{emailError}</Text>}
              </View>

              {/* Password Input */}
              <View style={styles.inputGroup}>
                <Text style={styles.label}>Password</Text>
                <View style={[styles.inputWrapper, passwordError ? styles.inputWrapperError : null]}>
                  <Ionicons name="lock-closed-outline" size={20} color={passwordError ? colors.danger : "#64748B"} style={styles.inputIcon} />
                  <TextInput
                    style={styles.input}
                    value={password}
                    onChangeText={handlePasswordChange}
                    placeholder="Min. 6 characters"
                    placeholderTextColor="#64748B"
                    secureTextEntry={!showPassword}
                    autoCapitalize="none"
                    editable={!isLoading}
                  />
                  <TouchableOpacity
                    style={styles.eyeButton}
                    onPress={() => setShowPassword(!showPassword)}
                    activeOpacity={0.7}
                    disabled={isLoading}
                  >
                    <Ionicons
                      name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                      size={20}
                      color="#64748B"
                    />
                  </TouchableOpacity>
                </View>
                {password.length > 0 && (
                  <View style={styles.strengthContainer}>
                    <View style={styles.strengthBarBg}>
                      <View 
                        style={[
                          styles.strengthBarFill, 
                          { width: getStrengthBarWidth(), backgroundColor: getStrengthColor() }
                        ]} 
                      />
                    </View>
                    <Text style={[styles.strengthLabel, { color: getStrengthColor() }]}>
                      {getStrengthLabel()}
                    </Text>
                  </View>
                )}
                {passwordError && <Text style={styles.errorText}>{passwordError}</Text>}
              </View>

              {/* Confirm Password Input */}
              <View style={styles.inputGroup}>
                <Text style={styles.label}>Confirm Password</Text>
                <View style={[styles.inputWrapper, confirmPasswordError ? styles.inputWrapperError : null]}>
                  <Ionicons name="lock-closed-outline" size={20} color={confirmPasswordError ? colors.danger : "#64748B"} style={styles.inputIcon} />
                  <TextInput
                    style={styles.input}
                    value={confirmPassword}
                    onChangeText={handleConfirmPasswordChange}
                    placeholder="Re-enter your password"
                    placeholderTextColor="#64748B"
                    secureTextEntry={!showConfirmPassword}
                    autoCapitalize="none"
                    editable={!isLoading}
                  />
                  <TouchableOpacity
                    style={styles.eyeButton}
                    onPress={() => setShowConfirmPassword(!showConfirmPassword)}
                    activeOpacity={0.7}
                    disabled={isLoading}
                  >
                    <Ionicons
                      name={showConfirmPassword ? 'eye-off-outline' : 'eye-outline'}
                      size={20}
                      color="#64748B"
                    />
                  </TouchableOpacity>
                </View>
                {confirmPasswordError && <Text style={styles.errorText}>{confirmPasswordError}</Text>}
              </View>

              {/* Sign Up Action Button */}
              <TouchableOpacity
                style={[styles.primaryButton, isLoading || !isFormValid ? styles.buttonDisabled : null]}
                onPress={handleSignUp}
                activeOpacity={0.8}
                disabled={isLoading || !isFormValid}
              >
                {isLoading ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <Text style={styles.primaryButtonText}>Create Account</Text>
                    <Ionicons name="sparkles" size={18} color="#FFFFFF" style={styles.buttonIconRight} />
                  </>
                )}
              </TouchableOpacity>
            </View>

            {/* Footer Navigation */}
            <View style={styles.footer}>
              <Text style={styles.footerText}>Already have an account? </Text>
              <TouchableOpacity
                onPress={() => router.push('/(auth)/login')}
                activeOpacity={0.7}
                disabled={isLoading}
              >
                <Text style={styles.footerLink}>Sign In</Text>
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
    paddingTop: 36,
    paddingBottom: 24,
    justifyContent: 'center',
  },
  header: {
    alignItems: 'center',
    marginBottom: 36,
  },
  logoCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(124, 62, 237, 0.06)', // Soft purple tint
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
    borderWidth: 1,
    borderColor: 'rgba(124, 62, 237, 0.15)',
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
    marginTop: 6,
    textAlign: 'center',
  },
  form: {
    gap: 18,
    marginBottom: 32,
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
    position: 'relative',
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
  eyeButton: {
    padding: 8,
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
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  footerText: {
    fontSize: 14,
    color: colors.textSecondary,
  },
  footerLink: {
    fontSize: 14,
    color: colors.primary,
    fontWeight: '700',
  },
  strengthContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
    paddingHorizontal: 4,
  },
  strengthBarBg: {
    flex: 1,
    height: 4,
    backgroundColor: '#E2E8F0', // Light slate-200 border
    borderRadius: 2,
    marginRight: 10,
    overflow: 'hidden',
  },
  strengthBarFill: {
    height: '100%',
    borderRadius: 2,
  },
  strengthLabel: {
    fontSize: 12,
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
