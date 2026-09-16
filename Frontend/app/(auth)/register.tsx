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
import { useLanguage } from '@/context/LanguageContext';
import { LanguageToggle } from '@/components/LanguageToggle';

export default function RegisterScreen() {
  const router = useRouter();
  const { signUp, user, isLoading: authLoading } = useAuth();
  const { t, isRTL, textAlign, flexDirection } = useLanguage();

  React.useEffect(() => {
    if (!authLoading && user) {
      router.replace('/(tabs)');
    }
  }, [user, authLoading]);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [gender, setGender] = useState<'women' | 'men'>('women');
  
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
    setEmailError(res.isValid ? undefined : (isRTL ? t.auth.validation.invalidEmail : res.error));
  };

  const handlePasswordChange = (val: string) => {
    setPassword(val);
    const res = validatePassword(val);
    setPasswordError(res.isValid ? undefined : (isRTL ? t.auth.validation.passwordLength : res.error));
    setPasswordStrength(res.strength);
    
    if (confirmPassword) {
      const confirmRes = validateConfirmPassword(val, confirmPassword);
      setConfirmPasswordError(confirmRes.isValid ? undefined : (isRTL ? t.auth.validation.passwordMismatch : confirmRes.error));
    } else {
      setConfirmPasswordError(undefined);
    }
  };

  const handleConfirmPasswordChange = (val: string) => {
    setConfirmPassword(val);
    const res = validateConfirmPassword(password, val);
    setConfirmPasswordError(res.isValid ? undefined : (isRTL ? t.auth.validation.passwordMismatch : res.error));
  };

  const handleSignUp = async () => {
    const emailRes = validateEmail(email);
    const passRes = validatePassword(password);
    const confirmRes = validateConfirmPassword(password, confirmPassword);

    setEmailError(emailRes.error ? (isRTL ? t.auth.validation.invalidEmail : emailRes.error) : undefined);
    setPasswordError(passRes.error ? (isRTL ? t.auth.validation.passwordLength : passRes.error) : undefined);
    setConfirmPasswordError(confirmRes.error ? (isRTL ? t.auth.validation.passwordMismatch : confirmRes.error) : undefined);

    if (!emailRes.isValid || !passRes.isValid || !confirmRes.isValid) {
      return;
    }

    setIsLoading(true);

    try {
      const { error } = await signUp(email, password, gender);
      setIsLoading(false);
      
      if (error) {
        Alert.alert(t.auth.signUpButton, error.message || t.common.error);
      } else {
        Alert.alert(
          isRTL ? 'החשבון נוצר בהצלחה! 🎉' : 'Account Created! 🎉',
          isRTL ? 'חשבון הארון החכם שלך נוצר בהצלחה. ברוך הבא!' : 'Your smart wardrobe account has been successfully created. Welcome aboard!',
          [
            {
              text: t.common.done,
              onPress: () => router.replace('/(tabs)'),
            },
          ]
        );
      }
    } catch (err: any) {
      setIsLoading(false);
      Alert.alert(t.auth.signUpButton, err.message || t.common.error);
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
    if (passwordStrength === 'weak') return isRTL ? 'סיסמה חלשה' : 'Weak Password';
    if (passwordStrength === 'medium') return isRTL ? 'סיסמה בינונית' : 'Medium Strength';
    return isRTL ? 'סיסמה חזקה' : 'Strong Password';
  };

  return (
    <View style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        {/* Top Language Toggle Bar */}
        <View style={styles.topBar}>
          <LanguageToggle compact />
        </View>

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
              <Text style={[styles.title, { textAlign }]}>{t.auth.createAccountTitle}</Text>
              <Text style={[styles.subtitle, { textAlign }]}>{t.auth.signUpSubtitle}</Text>
            </View>

            {/* Input Form Fields */}
            <View style={styles.form}>
              {/* Email Input */}
              <View style={styles.inputGroup}>
                <Text style={[styles.label, { textAlign }]}>{t.auth.emailLabel}</Text>
                <View style={[styles.inputWrapper, { flexDirection }, emailError ? styles.inputWrapperError : null]}>
                  <Ionicons name="mail-outline" size={20} color={emailError ? colors.danger : "#64748B"} style={styles.inputIcon} />
                  <TextInput
                    style={[styles.input, { textAlign }]}
                    value={email}
                    onChangeText={handleEmailChange}
                    placeholder={t.auth.emailPlaceholder}
                    placeholderTextColor="#64748B"
                    autoCapitalize="none"
                    autoComplete="email"
                    keyboardType="email-address"
                    editable={!isLoading}
                  />
                </View>
                {emailError && <Text style={[styles.errorText, { textAlign }]}>{emailError}</Text>}
              </View>

              {/* Gender Selection */}
              <View style={styles.inputGroup}>
                <Text style={[styles.label, { textAlign }]}>{t.auth.genderLabel}</Text>
                <View style={[styles.genderRow, { flexDirection }]}>
                  <TouchableOpacity
                    style={[
                      styles.genderOption,
                      gender === 'women' && styles.genderOptionActive,
                    ]}
                    onPress={() => setGender('women')}
                    activeOpacity={0.8}
                    disabled={isLoading}
                  >
                    <Ionicons
                      name="woman-outline"
                      size={20}
                      color={gender === 'women' ? '#9E5A38' : '#64748B'}
                      style={styles.genderIcon}
                    />
                    <Text
                      style={[
                        styles.genderText,
                        gender === 'women' && styles.genderTextActive,
                      ]}
                    >
                      {t.auth.genderFemale}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.genderOption,
                      gender === 'men' && styles.genderOptionActive,
                    ]}
                    onPress={() => setGender('men')}
                    activeOpacity={0.8}
                    disabled={isLoading}
                  >
                    <Ionicons
                      name="man-outline"
                      size={20}
                      color={gender === 'men' ? '#9E5A38' : '#64748B'}
                      style={styles.genderIcon}
                    />
                    <Text
                      style={[
                        styles.genderText,
                        gender === 'men' && styles.genderTextActive,
                      ]}
                    >
                      {t.auth.genderMale}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* Password Input */}
              <View style={styles.inputGroup}>
                <Text style={[styles.label, { textAlign }]}>{t.auth.passwordLabel}</Text>
                <View style={[styles.inputWrapper, { flexDirection }, passwordError ? styles.inputWrapperError : null]}>
                  <Ionicons name="lock-closed-outline" size={20} color={passwordError ? colors.danger : "#64748B"} style={styles.inputIcon} />
                  <TextInput
                    style={[styles.input, { textAlign }]}
                    value={password}
                    onChangeText={handlePasswordChange}
                    placeholder={t.auth.passwordPlaceholder}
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
                    <Text style={[styles.strengthLabel, { color: getStrengthColor(), textAlign }]}>
                      {getStrengthLabel()}
                    </Text>
                  </View>
                )}
                {passwordError && <Text style={[styles.errorText, { textAlign }]}>{passwordError}</Text>}
              </View>

              {/* Confirm Password Input */}
              <View style={styles.inputGroup}>
                <Text style={[styles.label, { textAlign }]}>{t.auth.confirmPasswordLabel}</Text>
                <View style={[styles.inputWrapper, { flexDirection }, confirmPasswordError ? styles.inputWrapperError : null]}>
                  <Ionicons name="shield-checkmark-outline" size={20} color={confirmPasswordError ? colors.danger : "#64748B"} style={styles.inputIcon} />
                  <TextInput
                    style={[styles.input, { textAlign }]}
                    value={confirmPassword}
                    onChangeText={handleConfirmPasswordChange}
                    placeholder={t.auth.confirmPasswordPlaceholder}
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
                {confirmPasswordError && (
                  <Text style={[styles.errorText, { textAlign }]}>{confirmPasswordError}</Text>
                )}
              </View>

              {/* Sign Up Trigger Button */}
              <TouchableOpacity
                style={[styles.primaryButton, isLoading || !isFormValid ? styles.buttonDisabled : null]}
                onPress={handleSignUp}
                activeOpacity={0.8}
                disabled={isLoading || !isFormValid}
              >
                {isLoading ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <View style={[styles.buttonContent, { flexDirection }]}>
                    <Text style={styles.primaryButtonText}>{t.auth.signUpButton}</Text>
                    <Ionicons
                      name={isRTL ? "arrow-back" : "arrow-forward"}
                      size={18}
                      color="#FFFFFF"
                      style={styles.buttonArrow}
                    />
                  </View>
                )}
              </TouchableOpacity>
            </View>

            {/* Footer Navigation */}
            <View style={[styles.footer, { flexDirection }]}>
              <Text style={styles.footerText}>{t.auth.haveAccountPrompt} </Text>
              <TouchableOpacity
                onPress={() => router.push('/(auth)/login')}
                activeOpacity={0.7}
                disabled={isLoading}
              >
                <Text style={styles.footerLink}>{t.auth.signInLink}</Text>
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
    backgroundColor: '#F8F9FA',
  },
  safeArea: {
    flex: 1,
  },
  topBar: {
    paddingHorizontal: 24,
    paddingTop: 8,
    justifyContent: 'flex-start',
    alignItems: 'flex-start',
  },
  keyboardView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingBottom: 40,
    justifyContent: 'center',
  },
  header: {
    alignItems: 'center',
    marginBottom: 24,
  },
  logoCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(124, 62, 237, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 15,
    color: '#64748B',
    lineHeight: 22,
  },
  form: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 3,
    marginBottom: 24,
  },
  inputGroup: {
    marginBottom: 16,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#334155',
    marginBottom: 8,
  },
  inputWrapper: {
    alignItems: 'center',
    backgroundColor: '#F8F9FA',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 52,
  },
  inputWrapperError: {
    borderColor: colors.danger,
    backgroundColor: '#FFF5F5',
  },
  inputIcon: {
    marginHorizontal: 4,
  },
  input: {
    flex: 1,
    height: '100%',
    fontSize: 15,
    color: '#0F172A',
    paddingHorizontal: 8,
  },
  eyeButton: {
    padding: 6,
  },
  errorText: {
    fontSize: 12,
    color: colors.danger,
    marginTop: 6,
    fontWeight: '500',
  },
  strengthContainer: {
    marginTop: 8,
  },
  strengthBarBg: {
    height: 4,
    backgroundColor: '#E2E8F0',
    borderRadius: 2,
    overflow: 'hidden',
    marginBottom: 4,
  },
  strengthBarFill: {
    height: '100%',
    borderRadius: 2,
  },
  strengthLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  genderRow: {
    gap: 12,
    marginTop: 4,
  },
  genderOption: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 48,
    backgroundColor: '#FAF6EE',
    borderWidth: 1.5,
    borderColor: '#EDE6DA',
    borderRadius: 14,
    paddingHorizontal: 12,
  },
  genderOptionActive: {
    borderColor: '#9E5A38',
    backgroundColor: '#F5EFEB',
  },
  genderIcon: {
    marginHorizontal: 6,
  },
  genderText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#64748B',
    fontFamily: Platform.OS === 'ios' ? 'System' : 'Assistant_600SemiBold',
  },
  genderTextActive: {
    color: '#9E5A38',
    fontWeight: '700',
  },
  primaryButton: {
    backgroundColor: colors.primary,
    borderRadius: 14,
    height: 52,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 8,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  buttonDisabled: {
    backgroundColor: '#CBD5E1',
    shadowOpacity: 0,
    elevation: 0,
  },
  buttonContent: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
    marginHorizontal: 6,
  },
  buttonArrow: {
    marginHorizontal: 4,
  },
  footer: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  footerText: {
    fontSize: 14,
    color: '#64748B',
  },
  footerLink: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.primary,
  },
});
