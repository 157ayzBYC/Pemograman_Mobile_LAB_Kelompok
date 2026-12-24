
import { router } from "expo-router";
import { useState } from "react";
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useFotocopy } from "@/context/fotocopy-context";

export default function LoginScreen() {
  const { clientAccounts, loginAsClient, loginAsAdmin, registerClientAccount } =
    useFotocopy();

  const [mode, setMode] = useState<"login" | "register">("login");
  const [selectedClientId, setSelectedClientId] = useState<string>(
    clientAccounts[0]?.id ?? "cli-1",
  );
  const [regName, setRegName] = useState("");
  const [regContact, setRegContact] = useState("");
  const [adminName, setAdminName] = useState("");

  function handleClientLogin() {
    loginAsClient(selectedClientId);
    router.replace("/client-home");
  }

  function handleRegisterClient() {
    const res = registerClientAccount(regName, regContact);
    if (!res.ok) {
      Alert.alert("Gagal Daftar", res.message);
      return;
    }
    setRegName("");
    setRegContact("");
    router.replace("/client-home");
  }

  function handleAdminLogin() {
    loginAsAdmin(adminName);
    setAdminName("");
    router.replace("/admin-home");
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={["bottom"]}>
      <ScrollView contentContainerStyle={styles.container}>
        {/* Logo Brand Fotocopy Online */}
        <View style={styles.brandRow}>
          <View style={styles.logoMark}>
            <Text style={styles.logoIcon}>🖨️</Text>
          </View>
          <View style={styles.flex1}>
            <Text style={styles.kicker}>MODUL 5 • FOTOCOPY ONLINE</Text>
            <Text style={styles.title}>PrintEase Studio</Text>
          </View>
        </View>

        <Text style={styles.subtitle}>
          Setiap sesi login baru me-reset izin akses dokumen (📄), mikrofon
          (🎙️), dan keyboard (⌨️).
        </Text>

        <View style={styles.segment}>
          <Pressable
            style={[styles.segBtn, mode === "login" && styles.segBtnActive]}
            onPress={() => setMode("login")}
          >
            <Text
              style={[styles.segText, mode === "login" && styles.segTextActive]}
            >
              👤 Masuk Client
            </Text>
          </Pressable>

          <Pressable
            style={[styles.segBtn, mode === "register" && styles.segBtnActive]}
            onPress={() => setMode("register")}
          >
            <Text
              style={[
                styles.segText,
                mode === "register" && styles.segTextActive,
              ]}
            >
              ✨ Daftar Client
            </Text>
          </Pressable>
        </View>

        {mode === "login" ? (
          <View style={styles.card}>
            <Text style={styles.label}>Pilih Akun Client</Text>

            <View style={styles.listGap}>
              {clientAccounts.map((acc) => {
                const active = acc.id === selectedClientId;

                return (
                  <Pressable
                    key={acc.id}
                    style={[styles.choice, active && styles.choiceActive]}
                    onPress={() => setSelectedClientId(acc.id)}
                  >
                    <Text
                      style={[
                        styles.choiceTitle,
                        active && styles.choiceTitleActive,
                      ]}
                    >
                      🙋 {acc.name}
                    </Text>
                    <Text style={styles.choiceSub}>{acc.phoneOrNim}</Text>
                  </Pressable>
                );
              })}
            </View>

            <Pressable style={styles.primaryBtn} onPress={handleClientLogin}>
              <Text style={styles.btnText}>🚀 Masuk sebagai Client</Text>
            </Pressable>
          </View>
        ) : (
          <View style={styles.card}>
            <Text style={styles.label}>Nama Client Baru</Text>
            <TextInput
              style={styles.input}
              placeholder="Contoh: Dina Putri"
              placeholderTextColor="#94A3B8"
              value={regName}
              onChangeText={setRegName}
            />

            <Text style={styles.label}>No. HP / NIM</Text>
            <TextInput
              style={styles.input}
              placeholder="Contoh: 0812-9988-7766"
              placeholderTextColor="#94A3B8"
              value={regContact}
              onChangeText={setRegContact}
            />

            <Pressable style={styles.primaryBtn} onPress={handleRegisterClient}>
              <Text style={styles.btnText}>✅ Daftar & Masuk</Text>
            </Pressable>
          </View>
        )}

        {/* Akses Admin */}
        <View style={styles.card}>
          <Text style={styles.label}>🛡️ Akses Admin Fotocopy</Text>

          <TextInput
            style={styles.input}
            placeholder="Nama Admin (opsional)"
            placeholderTextColor="#94A3B8"
            value={adminName}
            onChangeText={setAdminName}
          />

          <Pressable style={styles.secondaryBtn} onPress={handleAdminLogin}>
            <Text style={styles.btnText}>🛡️ Masuk sebagai Admin</Text>
          </Pressable>
        </View>

        {/* Demo Modul 6 */}
        <View style={styles.card}>
          <Text style={styles.label}>🔔 DEMO MODUL 6</Text>

          <Text style={styles.choiceSub}>
            Pengujian Local Notification, Scheduled Notification, dan Push
            Token.
          </Text>

          <Pressable
            style={styles.notificationBtn}
            onPress={() => router.push("/notification")}
          >
            <Text style={styles.btnText}>
              🔔 Buka Notification Center
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#FBF9F6",
  },
  container: {
    padding: 20,
    gap: 16,
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  logoMark: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: "#EEF2FF",
    borderWidth: 1,
    borderColor: "#C7D2FE",
    alignItems: "center",
    justifyContent: "center",
  },
  logoIcon: {
    fontSize: 26,
  },
  flex1: {
    flex: 1,
  },
  kicker: {
    fontSize: 11,
    fontWeight: "800",
    color: "#254EDB",
    letterSpacing: 0.9,
  },
  title: {
    fontSize: 26,
    fontWeight: "800",
    color: "#18181B",
  },
  subtitle: {
    fontSize: 13,
    color: "#57534E",
    lineHeight: 19,
  },
  segment: {
    flexDirection: "row",
    backgroundColor: "#EFECE6",
    padding: 4,
    borderRadius: 14,
  },
  segBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 11,
    alignItems: "center",
  },
  segBtnActive: {
    backgroundColor: "#FFFFFF",
  },
  segText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#57534E",
  },
  segTextActive: {
    color: "#18181B",
  },
  card: {
    backgroundColor: "#FFFFFF",
    padding: 16,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#E7E2DA",
    gap: 12,
  },
  label: {
    fontSize: 12,
    fontWeight: "700",
    color: "#57534E",
  },
  listGap: {
    gap: 8,
  },
  choice: {
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E7E2DA",
    backgroundColor: "#FAF8F5",
  },
  choiceActive: {
    borderColor: "#254EDB",
    backgroundColor: "#EEF2FF",
  },
  choiceTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#18181B",
  },
  choiceTitleActive: {
    color: "#254EDB",
  },
  choiceSub: {
    fontSize: 12,
    color: "#78716C",
    marginTop: 2,
  },
  input: {
    borderWidth: 1,
    borderColor: "#DDD6CC",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: "#18181B",
    backgroundColor: "#FAF8F5",
  },
  primaryBtn: {
    backgroundColor: "#254EDB",
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: "center",
  },
  secondaryBtn: {
    backgroundColor: "#0D9488",
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: "center",
  },
  notificationBtn: {
    backgroundColor: "#7C3AED",
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: "center",
  },
  btnText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
  },
});
