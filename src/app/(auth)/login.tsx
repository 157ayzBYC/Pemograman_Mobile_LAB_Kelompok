import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useFotocopy } from "@/context/fotocopy-context";
import { useTheme } from "@/context/ThemeContext";
import { supabase } from "../../lib/supabase";

type AuthTab = "email" | "demo";
type DemoClientMode = "pick" | "register";
type AccountRole = "client" | "admin";
type FocusedField =
  | "fullName"
  | "email"
  | "password"
  | "regName"
  | "regContact"
  | "adminName"
  | null;

const normalizeEmail = (rawInput: string) => {
  const cleaned = rawInput.trim().toLowerCase().replace(/\s+/g, "");
  if (!cleaned.includes("@")) {
    return `${cleaned}@studysuplay.com`;
  }
  return cleaned;
};

export default function LoginScreen() {
  const { isDark, colors, toggleTheme } = useTheme();
  const { clientAccounts, loginAsClient, loginAsAdmin, registerClientAccount } =
    useFotocopy();

  const [authTab, setAuthTab] = useState<AuthTab>("email");
  const [focusedField, setFocusedField] = useState<FocusedField>(null);

  const [isRegistering, setIsRegistering] = useState(false);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [role, setRole] = useState<AccountRole>("client");
  const [loading, setLoading] = useState(false);

  const [demoMode, setDemoMode] = useState<DemoClientMode>("pick");
  const [selectedClientId, setSelectedClientId] = useState<string>(
    clientAccounts[0]?.id ?? "cli-1",
  );
  const [regName, setRegName] = useState("");
  const [regContact, setRegContact] = useState("");
  const [adminName, setAdminName] = useState("");

  function handleBack() {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/");
    }
  }

  function syncSupabaseUserToContext(
    userEmail: string,
    displayName: string,
    resolvedRole: AccountRole,
    userId?: string,
  ) {
    if (resolvedRole === "admin") {
      loginAsAdmin(displayName);
      router.replace("/admin-home");
      return;
    }

    const existing = clientAccounts.find(
      (acc) => acc.phoneOrNim.toLowerCase() === userEmail.toLowerCase(),
    );

    if (existing) {
      loginAsClient(existing.id);
    } else {
      registerClientAccount(displayName, userEmail, userId);
    }

    router.replace("/client-home");
  }

  async function handleEmailAuth() {
    const rawEmail = email.trim();
    const validEmail = normalizeEmail(rawEmail);
    const cleanName = fullName.trim();

    if (!rawEmail || !password) {
      Alert.alert("Validasi", "Email/username dan password wajib diisi.");
      return;
    }

    if (password.length < 6) {
      Alert.alert("Validasi", "Password minimal 6 karakter.");
      return;
    }

    if (isRegistering && !cleanName) {
      Alert.alert("Validasi", "Nama lengkap wajib diisi.");
      return;
    }

    setLoading(true);
    try {
      if (isRegistering) {
        const { data, error } = await supabase.auth.signUp({
          email: validEmail,
          password,
          options: {
            data: {
              full_name: cleanName,
              role,
            },
          },
        });
        if (error) throw error;

        if (!data.session || !data.user) {
          Alert.alert(
            "Pendaftaran Berhasil",
            "Silakan cek email kamu untuk verifikasi akun, lalu masuk kembali.",
          );
          setIsRegistering(false);
          setPassword("");
          return;
        }

        const metaRole = data.user.user_metadata?.role;
        const resolvedRole: AccountRole =
          metaRole === "admin" || metaRole === "client" ? metaRole : role;
        const displayName =
          (data.user.user_metadata?.full_name as string | undefined) ||
          cleanName;

        syncSupabaseUserToContext(
          validEmail,
          displayName,
          resolvedRole,
          data.user.id,
        );
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: validEmail,
          password,
        });
        if (error) throw error;

        const user = data.user;
        const metaRole = user?.user_metadata?.role;
        const resolvedRole: AccountRole =
          metaRole === "admin" || metaRole === "client" ? metaRole : role;
        const displayName =
          (user?.user_metadata?.full_name as string | undefined) ||
          validEmail.split("@")[0];

        syncSupabaseUserToContext(
          validEmail,
          displayName,
          resolvedRole,
          user?.id,
        );
      }
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Terjadi kesalahan saat masuk.";
      Alert.alert("Autentikasi Gagal", message);
    } finally {
      setLoading(false);
    }
  }

  function handleDemoClientLogin() {
    loginAsClient(selectedClientId);
    router.replace("/client-home");
  }

  function handleDemoClientRegister() {
    const res = registerClientAccount(regName, regContact);
    if (!res.ok) {
      Alert.alert("Gagal Daftar", res.message);
      return;
    }
    setRegName("");
    setRegContact("");
    router.replace("/client-home");
  }

  function handleDemoAdminLogin() {
    loginAsAdmin(adminName.trim() || "Admin Fotocopy");
    setAdminName("");
    router.replace("/admin-home");
  }

  const inputBorder = (field: FocusedField) =>
    focusedField === field ? colors.accent : colors.border;

  const headingTitle =
    authTab === "email"
      ? isRegistering
        ? "Daftar"
        : "Masuk"
      : demoMode === "register"
        ? "Daftar"
        : "Masuk";

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: colors.bg }]}
      edges={["top", "bottom"]}
    >
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.inner}>
            <View style={styles.topBar}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Kembali ke halaman utama"
                hitSlop={8}
                style={({ pressed }) => [
                  styles.iconBtn,
                  pressed && styles.pressed,
                ]}
                onPress={handleBack}
              >
                <Ionicons name="arrow-back" size={22} color={colors.text} />
              </Pressable>

              <Text style={[styles.brandText, { color: colors.text }]}>
                PrintEase Studio
              </Text>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  isDark ? "Ganti ke tema terang" : "Ganti ke tema gelap"
                }
                hitSlop={8}
                style={({ pressed }) => [
                  styles.iconBtn,
                  pressed && styles.pressed,
                ]}
                onPress={toggleTheme}
              >
                <Ionicons
                  name={isDark ? "sunny-outline" : "moon-outline"}
                  size={20}
                  color={colors.text}
                />
              </Pressable>
            </View>

            <View style={styles.headingBlock}>
              <Text style={[styles.title, { color: colors.text }]}>
                {headingTitle}
              </Text>
            </View>

            <View style={[styles.tabRow, { borderBottomColor: colors.border }]}>
              <Pressable
                accessibilityRole="tab"
                accessibilityState={{ selected: authTab === "email" }}
                style={[
                  styles.tabItem,
                  authTab === "email" && {
                    borderBottomColor: colors.accent,
                  },
                ]}
                onPress={() => setAuthTab("email")}
              >
                <Text
                  style={[
                    styles.tabText,
                    {
                      color:
                        authTab === "email" ? colors.text : colors.textMuted,
                    },
                    authTab === "email" && styles.tabTextActive,
                  ]}
                >
                  Akun Email
                </Text>
              </Pressable>

              <Pressable
                accessibilityRole="tab"
                accessibilityState={{ selected: authTab === "demo" }}
                style={[
                  styles.tabItem,
                  authTab === "demo" && {
                    borderBottomColor: colors.accent,
                  },
                ]}
                onPress={() => setAuthTab("demo")}
              >
                <Text
                  style={[
                    styles.tabText,
                    {
                      color:
                        authTab === "demo" ? colors.text : colors.textMuted,
                    },
                    authTab === "demo" && styles.tabTextActive,
                  ]}
                >
                  Demo Lokal
                </Text>
              </Pressable>
            </View>

            {authTab === "email" ? (
              <View style={styles.form}>
                {isRegistering && (
                  <View style={styles.fieldGroup}>
                    <Text style={[styles.label, { color: colors.textMuted }]}>
                      Nama lengkap
                    </Text>
                    <TextInput
                      style={[
                        styles.input,
                        {
                          backgroundColor: colors.inputBg,
                          borderColor: inputBorder("fullName"),
                          color: colors.text,
                        },
                      ]}
                      placeholder="Contoh: Dina Putri"
                      placeholderTextColor={colors.textMuted}
                      selectionColor={colors.accent}
                      value={fullName}
                      onChangeText={setFullName}
                      onFocus={() => setFocusedField("fullName")}
                      onBlur={() => setFocusedField(null)}
                    />
                  </View>
                )}

                <View style={styles.fieldGroup}>
                  <Text style={[styles.label, { color: colors.textMuted }]}>
                    Peran
                  </Text>
                  <View style={styles.roleRow}>
                    {(["client", "admin"] as AccountRole[]).map((item) => {
                      const active = role === item;
                      return (
                        <Pressable
                          key={item}
                          accessibilityRole="button"
                          accessibilityState={{ selected: active }}
                          style={({ pressed }) => [
                            styles.roleBtn,
                            {
                              backgroundColor: active
                                ? colors.accentSoft
                                : colors.surface,
                              borderColor: active
                                ? colors.accent
                                : colors.border,
                            },
                            pressed && styles.pressed,
                          ]}
                          onPress={() => setRole(item)}
                        >
                          <Text
                            style={[
                              styles.roleText,
                              {
                                color: active ? colors.accent : colors.text,
                              },
                            ]}
                          >
                            {item === "client" ? "Client" : "Admin"}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={[styles.label, { color: colors.textMuted }]}>
                    Email atau username
                  </Text>
                  <TextInput
                    style={[
                      styles.input,
                      {
                        backgroundColor: colors.inputBg,
                        borderColor: inputBorder("email"),
                        color: colors.text,
                      },
                    ]}
                    placeholder="nama@email.com"
                    placeholderTextColor={colors.textMuted}
                    selectionColor={colors.accent}
                    autoCapitalize="none"
                    autoCorrect={false}
                    keyboardType="email-address"
                    value={email}
                    onChangeText={setEmail}
                    onFocus={() => setFocusedField("email")}
                    onBlur={() => setFocusedField(null)}
                  />
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={[styles.label, { color: colors.textMuted }]}>
                    Password
                  </Text>
                  <View
                    style={[
                      styles.passwordWrap,
                      {
                        backgroundColor: colors.inputBg,
                        borderColor: inputBorder("password"),
                      },
                    ]}
                  >
                    <TextInput
                      style={[styles.passwordInput, { color: colors.text }]}
                      placeholder="Minimal 6 karakter"
                      placeholderTextColor={colors.textMuted}
                      selectionColor={colors.accent}
                      secureTextEntry={!showPassword}
                      returnKeyType="done"
                      onSubmitEditing={() => void handleEmailAuth()}
                      value={password}
                      onChangeText={setPassword}
                      onFocus={() => setFocusedField("password")}
                      onBlur={() => setFocusedField(null)}
                    />
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={
                        showPassword
                          ? "Sembunyikan password"
                          : "Tampilkan password"
                      }
                      style={styles.eyeBtn}
                      onPress={() => setShowPassword((prev) => !prev)}
                    >
                      <Ionicons
                        name={showPassword ? "eye-off-outline" : "eye-outline"}
                        size={20}
                        color={colors.textMuted}
                      />
                    </Pressable>
                  </View>
                </View>

                <Pressable
                  accessibilityRole="button"
                  disabled={loading}
                  style={({ pressed }) => [
                    styles.primaryBtn,
                    { backgroundColor: colors.accent },
                    loading && styles.disabledBtn,
                    pressed && styles.pressed,
                  ]}
                  onPress={() => void handleEmailAuth()}
                >
                  {loading ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <Text style={styles.primaryBtnText}>
                      {isRegistering ? "Daftar & Masuk" : "Masuk"}
                    </Text>
                  )}
                </Pressable>

                <Pressable
                  accessibilityRole="button"
                  style={styles.switchBtn}
                  onPress={() => setIsRegistering((prev) => !prev)}
                >
                  <Text
                    style={[styles.switchText, { color: colors.textMuted }]}
                  >
                    {isRegistering
                      ? "Sudah punya akun? "
                      : "Belum punya akun? "}
                    <Text
                      style={[styles.switchAccent, { color: colors.accent }]}
                    >
                      {isRegistering ? "Masuk" : "Daftar"}
                    </Text>
                  </Text>
                </Pressable>
              </View>
            ) : (
              <View style={styles.form}>
                <View style={styles.roleRow}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ selected: demoMode === "pick" }}
                    style={[
                      styles.roleBtn,
                      {
                        backgroundColor:
                          demoMode === "pick"
                            ? colors.accentSoft
                            : colors.surface,
                        borderColor:
                          demoMode === "pick" ? colors.accent : colors.border,
                      },
                    ]}
                    onPress={() => setDemoMode("pick")}
                  >
                    <Text
                      style={[
                        styles.roleText,
                        {
                          color:
                            demoMode === "pick" ? colors.accent : colors.text,
                        },
                      ]}
                    >
                      Pilih Client
                    </Text>
                  </Pressable>

                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ selected: demoMode === "register" }}
                    style={[
                      styles.roleBtn,
                      {
                        backgroundColor:
                          demoMode === "register"
                            ? colors.accentSoft
                            : colors.surface,
                        borderColor:
                          demoMode === "register"
                            ? colors.accent
                            : colors.border,
                      },
                    ]}
                    onPress={() => setDemoMode("register")}
                  >
                    <Text
                      style={[
                        styles.roleText,
                        {
                          color:
                            demoMode === "register"
                              ? colors.accent
                              : colors.text,
                        },
                      ]}
                    >
                      Daftar Client
                    </Text>
                  </Pressable>
                </View>

                {demoMode === "pick" ? (
                  <View style={styles.sectionGap}>
                    <View style={styles.listGap}>
                      {clientAccounts.map((acc) => {
                        const active = acc.id === selectedClientId;
                        return (
                          <Pressable
                            key={acc.id}
                            accessibilityRole="button"
                            accessibilityState={{ selected: active }}
                            style={({ pressed }) => [
                              styles.choiceRow,
                              {
                                backgroundColor: active
                                  ? colors.accentSoft
                                  : colors.surface,
                                borderColor: active
                                  ? colors.accent
                                  : colors.border,
                              },
                              pressed && styles.pressed,
                            ]}
                            onPress={() => setSelectedClientId(acc.id)}
                          >
                            <View style={styles.flex}>
                              <Text
                                style={[
                                  styles.choiceTitle,
                                  {
                                    color: active ? colors.accent : colors.text,
                                  },
                                ]}
                              >
                                {acc.name}
                              </Text>
                              <Text
                                style={[
                                  styles.choiceSub,
                                  { color: colors.textMuted },
                                ]}
                              >
                                {acc.phoneOrNim}
                              </Text>
                            </View>
                            <Ionicons
                              name={
                                active ? "checkmark-circle" : "ellipse-outline"
                              }
                              size={20}
                              color={active ? colors.accent : colors.textMuted}
                            />
                          </Pressable>
                        );
                      })}
                    </View>

                    <Pressable
                      accessibilityRole="button"
                      style={({ pressed }) => [
                        styles.primaryBtn,
                        { backgroundColor: colors.accent },
                        pressed && styles.pressed,
                      ]}
                      onPress={handleDemoClientLogin}
                    >
                      <Text style={styles.primaryBtnText}>
                        Masuk sebagai Client
                      </Text>
                    </Pressable>
                  </View>
                ) : (
                  <View style={styles.sectionGap}>
                    <View style={styles.fieldGroup}>
                      <Text style={[styles.label, { color: colors.textMuted }]}>
                        Nama client baru
                      </Text>
                      <TextInput
                        style={[
                          styles.input,
                          {
                            backgroundColor: colors.inputBg,
                            borderColor: inputBorder("regName"),
                            color: colors.text,
                          },
                        ]}
                        placeholder="Contoh: Dina Putri"
                        placeholderTextColor={colors.textMuted}
                        selectionColor={colors.accent}
                        value={regName}
                        onChangeText={setRegName}
                        onFocus={() => setFocusedField("regName")}
                        onBlur={() => setFocusedField(null)}
                      />
                    </View>

                    <View style={styles.fieldGroup}>
                      <Text style={[styles.label, { color: colors.textMuted }]}>
                        No. HP / NIM
                      </Text>
                      <TextInput
                        style={[
                          styles.input,
                          {
                            backgroundColor: colors.inputBg,
                            borderColor: inputBorder("regContact"),
                            color: colors.text,
                          },
                        ]}
                        placeholder="Contoh: 0812-9988-7766"
                        placeholderTextColor={colors.textMuted}
                        selectionColor={colors.accent}
                        value={regContact}
                        onChangeText={setRegContact}
                        onFocus={() => setFocusedField("regContact")}
                        onBlur={() => setFocusedField(null)}
                      />
                    </View>

                    <Pressable
                      accessibilityRole="button"
                      style={({ pressed }) => [
                        styles.primaryBtn,
                        { backgroundColor: colors.accent },
                        pressed && styles.pressed,
                      ]}
                      onPress={handleDemoClientRegister}
                    >
                      <Text style={styles.primaryBtnText}>Daftar & Masuk</Text>
                    </Pressable>
                  </View>
                )}

                <View
                  style={[styles.divider, { backgroundColor: colors.border }]}
                />

                <View style={styles.sectionGap}>
                  <Text style={[styles.adminHeading, { color: colors.text }]}>
                    Akses Admin
                  </Text>
                  <TextInput
                    style={[
                      styles.input,
                      {
                        backgroundColor: colors.inputBg,
                        borderColor: inputBorder("adminName"),
                        color: colors.text,
                      },
                    ]}
                    placeholder="Nama Admin (opsional)"
                    placeholderTextColor={colors.textMuted}
                    selectionColor={colors.accent}
                    value={adminName}
                    onChangeText={setAdminName}
                    onFocus={() => setFocusedField("adminName")}
                    onBlur={() => setFocusedField(null)}
                  />
                  <Pressable
                    accessibilityRole="button"
                    style={({ pressed }) => [
                      styles.secondaryBtn,
                      {
                        backgroundColor: colors.surface,
                        borderColor: colors.border,
                      },
                      pressed && styles.pressed,
                    ]}
                    onPress={handleDemoAdminLogin}
                  >
                    <Text
                      style={[styles.secondaryBtnText, { color: colors.text }]}
                    >
                      Masuk sebagai Admin
                    </Text>
                  </Pressable>
                </View>
              </View>
            )}

          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 32,
    flexGrow: 1,
  },
  inner: {
    width: "100%",
    maxWidth: 440,
    alignSelf: "center",
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 28,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  brandText: {
    fontSize: 15,
    fontWeight: "700",
    letterSpacing: -0.2,
  },
  headingBlock: {
    marginBottom: 24,
  },
  title: {
    fontSize: 32,
    lineHeight: 38,
    fontWeight: "800",
    letterSpacing: -0.7,
  },
  tabRow: {
    flexDirection: "row",
    gap: 24,
    borderBottomWidth: 1,
    marginBottom: 24,
  },
  tabItem: {
    paddingBottom: 12,
    borderBottomWidth: 2,
    borderBottomColor: "transparent",
    marginBottom: -1,
  },
  tabText: {
    fontSize: 14,
    fontWeight: "500",
  },
  tabTextActive: {
    fontWeight: "700",
  },
  form: {
    gap: 18,
  },
  sectionGap: {
    gap: 14,
  },
  fieldGroup: {
    gap: 8,
  },
  label: {
    fontSize: 13,
    fontWeight: "600",
  },
  roleRow: {
    flexDirection: "row",
    gap: 10,
  },
  roleBtn: {
    flex: 1,
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  roleText: {
    fontSize: 14,
    fontWeight: "600",
  },
  input: {
    height: 50,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1,
    fontSize: 15,
  },
  passwordWrap: {
    height: 50,
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 10,
    borderWidth: 1,
  },
  passwordInput: {
    flex: 1,
    height: "100%",
    paddingHorizontal: 14,
    fontSize: 15,
  },
  eyeBtn: {
    height: "100%",
    paddingHorizontal: 14,
    justifyContent: "center",
    alignItems: "center",
  },
  primaryBtn: {
    height: 50,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 6,
  },
  primaryBtnText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
  },
  secondaryBtn: {
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryBtnText: {
    fontSize: 14,
    fontWeight: "700",
  },
  disabledBtn: {
    opacity: 0.65,
  },
  switchBtn: {
    alignItems: "center",
    paddingVertical: 6,
  },
  switchText: {
    fontSize: 14,
  },
  switchAccent: {
    fontWeight: "700",
  },
  listGap: {
    gap: 10,
  },
  choiceRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingVertical: 13,
    borderRadius: 10,
    borderWidth: 1,
    gap: 10,
  },
  choiceTitle: {
    fontSize: 14,
    fontWeight: "700",
  },
  choiceSub: {
    fontSize: 13,
    marginTop: 2,
  },
  divider: {
    height: 1,
    marginVertical: 4,
  },
  adminHeading: {
    fontSize: 15,
    fontWeight: "700",
  },
  pressed: {
    opacity: 0.78,
  },
});
