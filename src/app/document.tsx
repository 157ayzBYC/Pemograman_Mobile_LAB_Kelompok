/*
==================================================
TABLE OF CONTENTS
1.1 IMPORTS SECTION
1.2 EXPORT DEFAULT FUNCTION
    2.1 STATE SECTION
    2.2 FUNCTION SECTION
    2.3 MAIN RENDER SECTION
1.3 STYLESHEET SECTION
==================================================
*/

// 1.1 IMPORTS SECTION
import * as DocumentPicker from "expo-document-picker";
import { useRef, useState } from "react";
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

import { ServiceType, useFotocopy } from "@/context/fotocopy-context";

// 1.2 EXPORT DEFAULT FUNCTION
export default function DocumentScreen() {
  const { submitDocumentOrder, activeClientId, userName } = useFotocopy();

  // 2.1 STATE SECTION
  // Awalnya ditandai belum ada izin/belum diverifikasi pada sesi akses dokumen ini
  const [hasDocPermission, setHasDocPermission] = useState<boolean>(false);
  const [document, setDocument] =
    useState<DocumentPicker.DocumentPickerAsset | null>(null);
  const [isPickingDoc, setIsPickingDoc] = useState(false);
  const pickingDocRef = useRef(false);
  const [serviceType, setServiceType] = useState<ServiceType>("Print");
  const [printNote, setPrintNote] = useState<string>(
    "A4 • Hitam Putih • Jilid Lakban",
  );

  // 2.2 FUNCTION SECTION
  async function requestDocumentAccessAndPick() {
    if (pickingDocRef.current) return;
    pickingDocRef.current = true;
    setIsPickingDoc(true);

    try {
      // Minta konfirmasi/izin akses penyimpanan dokumen sebelum membuka picker
      setHasDocPermission(true);

      const result = await DocumentPicker.getDocumentAsync({
        type: "*/*",
        copyToCacheDirectory: true,
      });

      if (result.canceled) {
        return;
      }

      setDocument(result.assets[0]);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      if (message.includes("Different document picking in progress")) {
        Alert.alert(
          "Pemilih File Masih Aktif",
          "Tutup pemilih file sebelumnya terlebih dahulu, atau muat ulang aplikasi (Reload) jika masih tersangkut.",
        );
      } else {
        setHasDocPermission(false);
        Alert.alert(
          "Izin / Akses Gagal",
          "Tidak dapat mengakses penyimpanan dokumen pada perangkat.",
        );
      }
    } finally {
      pickingDocRef.current = false;
      setIsPickingDoc(false);
    }
  }

  function revokePermissionSimulation() {
    setHasDocPermission(false);
    setDocument(null);
  }

  function handleSendToAdmin() {
    if (!hasDocPermission) {
      Alert.alert(
        "Belum Ada Izin",
        "Berikan/minta izin akses dokumen terlebih dahulu sebelum memilih dan mengirim file.",
      );
      return;
    }

    if (!document) {
      Alert.alert("Pilih File Dulu", "Silakan pilih dokumen terlebih dahulu.");
      return;
    }

    const sizeLabel = document.size
      ? `${(document.size / 1024).toFixed(2)} KB`
      : "Tidak diketahui";

    submitDocumentOrder({
      clientId: activeClientId,
      clientName: userName || "Client",
      serviceType,
      fileName: document.name,
      mimeType: document.mimeType ?? "application/octet-stream",
      sizeLabel,
      note: printNote.trim() || "Standar",
    });

    Alert.alert(
      "Terkirim ke Admin",
      `Dokumen "${document.name}" (${serviceType}) kini terbaca di halaman Admin.`,
    );
    setDocument(null);
  }

  // 2.3 MAIN RENDER SECTION
  return (
    <SafeAreaView style={styles.safeArea} edges={["bottom"]}>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.title}>Scan / Print / Fotocopy Dokumen</Text>
        <Text style={styles.subtitle}>
          Status awal akses dokumen ditandai belum ada izin hingga pengguna
          mengaktifkan/membuka akses file perangkat.
        </Text>

        {/* Kotak Status Izin Dokumen */}
        <View style={styles.permissionBox}>
          <View>
            <Text style={styles.permLabel}>Status Izin Akses Dokumen:</Text>
            <Text
              style={[
                styles.permStatus,
                { color: hasDocPermission ? "#15803D" : "#B91C1C" },
              ]}
            >
              {hasDocPermission
                ? "Diizinkan (Akses Dokumen Aktif)"
                : "Belum Ada Izin (Perlu Minta Izin Akses)"}
            </Text>
          </View>

          {hasDocPermission && (
            <Pressable
              style={styles.resetPermBtn}
              onPress={revokePermissionSimulation}
            >
              <Text style={styles.resetPermText}>Reset</Text>
            </Pressable>
          )}
        </View>

        <View style={styles.serviceRow}>
          {(["Print", "Scan", "Fotocopy"] as ServiceType[]).map((type) => (
            <Pressable
              key={type}
              style={[
                styles.serviceChip,
                serviceType === type && styles.serviceChipActive,
              ]}
              onPress={() => setServiceType(type)}
            >
              <Text
                style={[
                  styles.serviceText,
                  serviceType === type && styles.serviceTextActive,
                ]}
              >
                {type}
              </Text>
            </Pressable>
          ))}
        </View>

        <Pressable
          style={styles.button}
          disabled={isPickingDoc}
          onPress={() => void requestDocumentAccessAndPick()}
        >
          <Text style={styles.buttonText}>
            {isPickingDoc
              ? "Membuka File..."
              : !hasDocPermission
                ? "Minta Izin & Pilih Dokumen"
                : document
                  ? "Ganti Dokumen"
                  : "Pilih Dokumen dari Perangkat"}
          </Text>
        </Pressable>

        {document && (
          <View style={styles.result}>
            <Text style={styles.label}>Layanan</Text>
            <Text style={styles.value}>{serviceType}</Text>

            <Text style={styles.label}>Nama File</Text>
            <Text style={styles.value}>{document.name}</Text>

            <Text style={styles.label}>Ukuran</Text>
            <Text style={styles.value}>
              {document.size
                ? `${(document.size / 1024).toFixed(2)} KB (${document.size} bytes)`
                : "Tidak diketahui"}
            </Text>

            <Text style={styles.label}>MIME Type</Text>
            <Text style={styles.value}>
              {document.mimeType ?? "Tidak diketahui"}
            </Text>

            <Text style={styles.label}>Catatan Pengerjaan</Text>
            <TextInput
              style={styles.input}
              value={printNote}
              onChangeText={setPrintNote}
              placeholder="Contoh: A4, warna, rangkap 2"
            />

            <Text style={styles.label}>File URI</Text>
            <Text style={styles.uri}>{document.uri}</Text>

            <Pressable style={styles.sendButton} onPress={handleSendToAdmin}>
              <Text style={styles.sendButtonText}>
                Kirim ke Admin ({serviceType})
              </Text>
            </Pressable>

            <Pressable
              style={styles.clearButton}
              onPress={() => setDocument(null)}
            >
              <Text style={styles.clearButtonText}>Batalkan Pilihan</Text>
            </Pressable>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

// 1.3 STYLESHEET SECTION
const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#F8FAFC" },
  container: { padding: 20, gap: 12 },
  title: { fontSize: 22, fontWeight: "800", color: "#0F172A" },
  subtitle: { fontSize: 13, color: "#475569", lineHeight: 19 },
  permissionBox: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  permLabel: { fontSize: 12, fontWeight: "700", color: "#475569" },
  permStatus: { fontSize: 13, fontWeight: "800", marginTop: 2 },
  resetPermBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: "#CBD5E1",
  },
  resetPermText: { fontSize: 12, fontWeight: "700", color: "#334155" },
  serviceRow: { flexDirection: "row", gap: 8 },
  serviceChip: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#CBD5E1",
    backgroundColor: "#FFFFFF",
    alignItems: "center",
  },
  serviceChipActive: { backgroundColor: "#0F766E", borderColor: "#0F766E" },
  serviceText: { fontWeight: "700", color: "#334155", fontSize: 13 },
  serviceTextActive: { color: "#FFFFFF" },
  button: {
    backgroundColor: "#1E3A8A",
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: "center",
  },
  buttonText: { color: "#FFFFFF", fontSize: 15, fontWeight: "700" },
  result: {
    marginTop: 6,
    backgroundColor: "#FFFFFF",
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    gap: 6,
  },
  label: { fontSize: 12, fontWeight: "700", color: "#64748B", marginTop: 4 },
  value: { fontSize: 15, fontWeight: "600", color: "#0F172A" },
  input: {
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 14,
    color: "#0F172A",
    backgroundColor: "#F8FAFC",
  },
  uri: { fontSize: 12, color: "#334155" },
  sendButton: {
    marginTop: 10,
    backgroundColor: "#0F766E",
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: "center",
  },
  sendButtonText: { color: "#FFFFFF", fontWeight: "700", fontSize: 14 },
  clearButton: {
    marginTop: 4,
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#CBD5E1",
  },
  clearButtonText: { color: "#475569", fontWeight: "600", fontSize: 13 },
});
