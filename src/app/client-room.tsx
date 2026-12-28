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
import {
  AudioModule,
  RecordingPresets,
  setAudioModeAsync,
  useAudioPlayer,
  useAudioPlayerStatus,
  useAudioRecorder,
  useAudioRecorderState,
} from "expo-audio";
import * as DocumentPicker from "expo-document-picker";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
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

import { useAuth } from "@/context/AuthContext";
import {
  ServiceType,
  TextChatItem,
  useFotocopy,
  VoiceNoteItem,
} from "@/context/fotocopy-context";

type RoomTab = "dokumen" | "atk" | "chat";

type TimelineEntry =
  | { kind: "text"; createdAt: number; data: TextChatItem }
  | { kind: "voice"; createdAt: number; data: VoiceNoteItem };

function getAtkIcon(name: string): string {
  const lower = name.toLowerCase();
  if (lower.includes("pensil")) return "✏️";
  if (lower.includes("pulpen")) return "🖊️";
  if (lower.includes("kertas") || lower.includes("hvs")) return "📄";
  if (lower.includes("map")) return "🗂️";
  return "📦";
}

function VoiceBubble({
  item,
  isMine,
  activeUri,
  onSelectPlay,
}: {
  item: VoiceNoteItem;
  isMine: boolean;
  activeUri: string | null;
  onSelectPlay: (uri: string) => void;
}) {
  const player = useAudioPlayer(item.uri);
  const status = useAudioPlayerStatus(player);
  const isPlaying = activeUri === item.uri && status.playing;

  async function handlePlay() {
    try {
      await setAudioModeAsync({
        allowsRecording: false,
        playsInSilentMode: true,
      });

      if (status.playing) {
        player.pause();
        return;
      }

      if (
        status.duration > 0 &&
        status.currentTime >= Math.max(0, status.duration - 0.1)
      ) {
        await player.seekTo(0);
      }

      onSelectPlay(item.uri);
      player.play();
    } catch (err) {
      console.log("ERROR PLAY VN:", err);
      const message = err instanceof Error ? err.message : String(err);
      Alert.alert("Gagal Memutar", message);
    }
  }

  return (
    <View
      style={[styles.bubble, isMine ? styles.bubbleMine : styles.bubbleOther]}
    >
      <View style={styles.row}>
        <Text style={[styles.bubbleSender, isMine && styles.textMine]}>
          🎙️ {item.senderName}
        </Text>
        <Text style={[styles.timeText, isMine && styles.timeTextMine]}>
          {item.timeLabel}
        </Text>
      </View>
      <Pressable
        style={[styles.playBtn, isMine && styles.playBtnMine]}
        onPress={handlePlay}
      >
        <Text style={[styles.playText, isMine && styles.playTextMine]}>
          {isPlaying ? "⏸ Jeda" : "▶ Putar Voice Note"}
        </Text>
      </Pressable>
    </View>
  );
}

// 1.2 EXPORT DEFAULT FUNCTION
export default function ClientRoomScreen() {
  const params = useLocalSearchParams<{ clientId?: string }>();
  const {
    currentRole,
    activeClientId,
    clientAccounts,
    sessionPerms,
    setSessionPerm,
    atkItems,
    atkPurchases,
    buyAtkItem,
    restockAtkItem,
    orders,
    submitDocumentOrder,
    updateOrderStatus,
    voiceNotes,
    addVoiceNote,
    textChats,
    addTextChat,
    logout: logoutFotocopy,
  } = useFotocopy();
  const { logout: logoutAuth } = useAuth();

  // 2.1 STATE SECTION
  const roomClientId =
    params.clientId || activeClientId || clientAccounts[0]?.id || "cli-1";
  const roomClient =
    clientAccounts.find((c) => c.id === roomClientId) ?? clientAccounts[0];
  const senderRole = currentRole ?? "Client";
  const isAdmin = senderRole === "Admin";

  const [tab, setTab] = useState<RoomTab>("dokumen");

  function handleBack() {
    router.replace(isAdmin ? "/admin-home" : "/client-home");
  }

  function handleLogout() {
    logoutFotocopy();
    void logoutAuth().catch((error) => {
      const message = error instanceof Error ? error.message : String(error);
      Alert.alert("Gagal Keluar", message);
    });
    router.replace("/");
  }

  // Dokumen
  const [pickedDoc, setPickedDoc] =
    useState<DocumentPicker.DocumentPickerAsset | null>(null);
  const [serviceType, setServiceType] = useState<ServiceType>("Print");
  const [printNote, setPrintNote] = useState("A4 • Hitam Putih");

  // ATK (khusus Client)
  const [quantities, setQuantities] = useState<Record<string, number>>({});

  // Voice & Chat teks
  const [activeUri, setActiveUri] = useState<string | null>(null);
  const [chatInput, setChatInput] = useState("");

  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recorderState = useAudioRecorderState(recorder);

  const roomOrders = orders.filter((o) => o.clientId === roomClientId);
  const roomVoices = voiceNotes.filter((v) => v.clientId === roomClientId);
  const roomTexts = textChats.filter((t) => t.clientId === roomClientId);
  const roomPurchases = atkPurchases.filter((p) => p.clientId === roomClientId);

  const timeline = useMemo<TimelineEntry[]>(() => {
    const texts: TimelineEntry[] = roomTexts.map((data, idx) => ({
      kind: "text",
      createdAt: Number(data.id.replace(/\D/g, "")) || idx,
      data,
    }));
    const voices: TimelineEntry[] = roomVoices.map((data, idx) => ({
      kind: "voice",
      createdAt: Number(data.id.replace(/\D/g, "")) || idx,
      data,
    }));
    return [...texts, ...voices].sort((a, b) => a.createdAt - b.createdAt);
  }, [roomTexts, roomVoices]);

  // 2.2 FUNCTION SECTION
  useEffect(() => {
    (async () => {
      try {
        await AudioModule.getRecordingPermissionsAsync();
      } catch (err) {
        console.log("ERROR CHECK MIC:", err);
      }
    })();
  }, [sessionPerms.mic]);

  function askDocPermission(): Promise<boolean> {
    if (sessionPerms.doc) return Promise.resolve(true);

    return new Promise((resolve) => {
      Alert.alert(
        "Izin Akses Dokumen Perangkat",
        "Izinkan aplikasi mengakses file dokumen dari penyimpanan perangkat untuk keperluan cetak/scan?",
        [
          {
            text: "Tolak",
            style: "cancel",
            onPress: () => {
              setSessionPerm("doc", false);
              Alert.alert("Izin Ditolak", "Akses dokumen tidak diizinkan.");
              resolve(false);
            },
          },
          {
            text: "Izinkan",
            onPress: () => {
              setSessionPerm("doc", true);
              Alert.alert(
                "Izin Aktif",
                "Akses dokumen diizinkan untuk sesi ini.",
              );
              resolve(true);
            },
          },
        ],
      );
    });
  }

  function askKeyboardPermission(): Promise<boolean> {
    if (sessionPerms.keyboard) return Promise.resolve(true);

    return new Promise((resolve) => {
      Alert.alert(
        "Izin Akses Input Keyboard",
        "Izinkan penggunaan input keyboard perangkat untuk mengirim pesan teks pada room ini?",
        [
          {
            text: "Tolak",
            style: "cancel",
            onPress: () => {
              setSessionPerm("keyboard", false);
              Alert.alert("Izin Ditolak", "Input keyboard tidak diaktifkan.");
              resolve(false);
            },
          },
          {
            text: "Izinkan",
            onPress: () => {
              setSessionPerm("keyboard", true);
              resolve(true);
            },
          },
        ],
      );
    });
  }

  function askMicPermission(): Promise<boolean> {
    if (sessionPerms.mic) return Promise.resolve(true);

    return new Promise((resolve) => {
      Alert.alert(
        "Izin Mikrofon Perangkat",
        "Izinkan aplikasi mengakses mikrofon perangkat untuk merekam voice note?",
        [
          {
            text: "Tolak",
            style: "cancel",
            onPress: () => {
              setSessionPerm("mic", false);
              Alert.alert("Izin Ditolak", "Mikrofon tidak diizinkan.");
              resolve(false);
            },
          },
          {
            text: "Izinkan",
            onPress: async () => {
              try {
                const req =
                  await AudioModule.requestRecordingPermissionsAsync();
                setSessionPerm("mic", req.granted);
                if (!req.granted) {
                  Alert.alert(
                    "Izin Ditolak",
                    "Aktifkan izin mikrofon di pengaturan perangkat.",
                  );
                }
                resolve(req.granted);
              } catch (err) {
                console.log("ERROR REQ MIC:", err);
                resolve(false);
              }
            },
          },
        ],
      );
    });
  }

  async function handlePickDoc() {
    const ok = await askDocPermission();
    if (!ok) return;

    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: "*/*",
        copyToCacheDirectory: true,
      });
      if (res.canceled) return;
      setPickedDoc(res.assets[0]);
    } catch (err) {
      console.log("ERROR PICK DOC:", err);
      Alert.alert("Gagal", "Tidak dapat membuka file dokumen.");
    }
  }

  async function handleSendDoc() {
    const ok = await askDocPermission();
    if (!ok) return;
    if (!pickedDoc) {
      Alert.alert("Pilih File", "Pilih dokumen terlebih dahulu.");
      return;
    }

    submitDocumentOrder({
      clientId: roomClientId,
      clientName: roomClient?.name || "Client",
      serviceType,
      fileName: pickedDoc.name,
      mimeType: pickedDoc.mimeType ?? "application/octet-stream",
      sizeLabel: pickedDoc.size
        ? `${(pickedDoc.size / 1024).toFixed(2)} KB`
        : "Tidak diketahui",
      note: printNote.trim() || "Standar",
    });

    setPickedDoc(null);
    Alert.alert("Terkirim", "Dokumen masuk ke room dan terbaca oleh Admin.");
  }

  function getQty(id: string) {
    return quantities[id] ?? 1;
  }

  function changeQty(id: string, delta: number) {
    setQuantities((prev) => ({
      ...prev,
      [id]: Math.max(1, (prev[id] ?? 1) + delta),
    }));
  }

  async function handleStartRecord() {
    const ok = await askMicPermission();
    if (!ok) return;

    try {
      setActiveUri(null);
      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      });
      await recorder.prepareToRecordAsync();
      recorder.record();
    } catch (err) {
      console.log("ERROR START RECORD:", err);
      const message = err instanceof Error ? err.message : String(err);
      Alert.alert("Gagal Merekam", message);
    }
  }

  async function handleStopRecord() {
    try {
      await recorder.stop();
      const recordedUri = recorder.uri;
      console.log("RECORDED URI:", recordedUri);
      if (!recordedUri) {
        Alert.alert("Kosong", "URI rekaman tidak ditemukan.");
        return;
      }
      addVoiceNote(roomClientId, senderRole, recordedUri);
    } catch (err) {
      console.log("ERROR STOP RECORD:", err);
      const message = err instanceof Error ? err.message : String(err);
      Alert.alert("Gagal Menghentikan", message);
    }
  }

  async function handleSendText() {
    const ok = await askKeyboardPermission();
    if (!ok) return;
    if (!chatInput.trim()) return;
    addTextChat(roomClientId, senderRole, chatInput);
    setChatInput("");
  }

  // 2.3 MAIN RENDER SECTION
  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "bottom"]}>
      <View style={styles.roomHeader}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Kembali ke ${isAdmin ? "halaman Admin" : "halaman Client"}`}
          style={styles.backBtn}
          onPress={handleBack}
        >
          <Text style={styles.backBtnText}>←</Text>
        </Pressable>
        <View style={styles.roomHeading}>
          <Text style={styles.roomTitle}>
            {isAdmin ? "🛡️" : "🙋"} {roomClient?.name ?? "Client"}
          </Text>
          <Text style={styles.roomSub}>
            Peran: {senderRole} • Izin — 📄{" "}
            {sessionPerms.doc ? "Aktif" : "Belum"} • 🎙️{" "}
            {sessionPerms.mic ? "Aktif" : "Belum"} • ⌨️{" "}
            {sessionPerms.keyboard ? "Aktif" : "Belum"}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Keluar dari akun"
          style={styles.logoutBtn}
          onPress={() => void handleLogout()}
        >
          <Text style={styles.logoutText}>Keluar</Text>
        </Pressable>
      </View>

      <ScrollView style={styles.flex} contentContainerStyle={styles.container}>
        <View style={styles.segment}>
          <Pressable
            style={[styles.segBtn, tab === "dokumen" && styles.segBtnActive]}
            onPress={() => setTab("dokumen")}
          >
            <Text
              style={[
                styles.segText,
                tab === "dokumen" && styles.segTextActive,
              ]}
            >
              📄 Dokumen ({roomOrders.length})
            </Text>
          </Pressable>
          <Pressable
            style={[styles.segBtn, tab === "atk" && styles.segBtnActive]}
            onPress={() => setTab("atk")}
          >
            <Text
              style={[styles.segText, tab === "atk" && styles.segTextActive]}
            >
              ✏️ ATK ({roomPurchases.length})
            </Text>
          </Pressable>
          <Pressable
            style={[styles.segBtn, tab === "chat" && styles.segBtnActive]}
            onPress={() => setTab("chat")}
          >
            <Text
              style={[styles.segText, tab === "chat" && styles.segTextActive]}
            >
              💬 Chat ({timeline.length})
            </Text>
          </Pressable>
        </View>

        {/* TAB DOKUMEN */}
        {tab === "dokumen" && (
          <View style={styles.gap12}>
            {!isAdmin && (
              <View style={styles.card}>
                <View style={styles.serviceRow}>
                  {(["Print", "Scan", "Fotocopy"] as ServiceType[]).map((s) => (
                    <Pressable
                      key={s}
                      style={[
                        styles.chip,
                        serviceType === s && styles.chipActive,
                      ]}
                      onPress={() => setServiceType(s)}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          serviceType === s && styles.chipTextActive,
                        ]}
                      >
                        {s === "Print" ? "🖨️" : s === "Scan" ? "📷" : "📑"} {s}
                      </Text>
                    </Pressable>
                  ))}
                </View>

                <Pressable style={styles.primaryBtn} onPress={handlePickDoc}>
                  <Text style={styles.btnText}>
                    {pickedDoc ? "🔄 Ganti File" : "📂 Pilih Dokumen"}
                  </Text>
                </Pressable>

                {pickedDoc && (
                  <View style={styles.pickedBox}>
                    <Text style={styles.bold}>📄 {pickedDoc.name}</Text>
                    <TextInput
                      style={styles.input}
                      value={printNote}
                      onChangeText={setPrintNote}
                      placeholder="Catatan cetak / scan"
                    />
                    <Pressable style={styles.tealBtn} onPress={handleSendDoc}>
                      <Text style={styles.btnText}>📤 Kirim ke Room</Text>
                    </Pressable>
                  </View>
                )}
              </View>
            )}

            {roomOrders.map((ord) => (
              <View key={ord.id} style={styles.card}>
                <View style={styles.row}>
                  <Text style={styles.bold}>
                    📄 [{ord.serviceType}] {ord.fileName}
                  </Text>
                  <Text style={styles.timeText}>{ord.createdAt}</Text>
                </View>
                <Text style={styles.meta}>
                  {ord.note} • {ord.sizeLabel}
                </Text>
                <Text style={styles.statusText}>Status: {ord.status}</Text>
                {isAdmin && (
                  <View style={styles.rowGap}>
                    <Pressable
                      style={styles.smallPrimary}
                      onPress={() =>
                        updateOrderStatus(ord.id, "Sedang Dikerjakan")
                      }
                    >
                      <Text style={styles.smallBtnText}>⚙️ Proses</Text>
                    </Pressable>
                    <Pressable
                      style={styles.smallTeal}
                      onPress={() => updateOrderStatus(ord.id, "Selesai")}
                    >
                      <Text style={styles.smallBtnText}>✅ Selesai</Text>
                    </Pressable>
                  </View>
                )}
              </View>
            ))}
          </View>
        )}

        {/* TAB ATK */}
        {tab === "atk" && (
          <View style={styles.gap12}>
            {isAdmin && (
              <View style={styles.card}>
                <Text style={styles.sectionTitle}>
                  🛒 Dibeli oleh {roomClient?.name ?? "Client"} (
                  {roomPurchases.length})
                </Text>

                {roomPurchases.length === 0 ? (
                  <Text style={styles.emptyText}>
                    Client ini belum melakukan pembelian ATK.
                  </Text>
                ) : (
                  roomPurchases.map((pur) => (
                    <View key={pur.id} style={styles.purchaseRow}>
                      <View style={styles.flex1}>
                        <Text style={styles.purchaseItem}>
                          {getAtkIcon(pur.itemName)} {pur.itemName} × {pur.qty}
                        </Text>
                        <Text style={styles.meta}>
                          Total: Rp {pur.totalPrice.toLocaleString("id-ID")}
                        </Text>
                      </View>
                      <Text style={styles.timeText}>{pur.timeLabel}</Text>
                    </View>
                  ))
                )}
              </View>
            )}

            {atkItems.map((item) => {
              const qty = getQty(item.id);
              return (
                <View key={item.id} style={styles.card}>
                  <View style={styles.row}>
                    <Text style={styles.itemName}>
                      {getAtkIcon(item.name)} {item.name}
                    </Text>
                    <Text style={styles.stockText}>Stok: {item.stock}</Text>
                  </View>
                  <Text style={styles.meta}>
                    Rp {item.price.toLocaleString("id-ID")} / pcs
                  </Text>

                  {!isAdmin ? (
                    <>
                      <View style={styles.qtyRow}>
                        <Pressable
                          style={styles.qtyBtn}
                          onPress={() => changeQty(item.id, -1)}
                        >
                          <Text style={styles.qtyBtnText}>-</Text>
                        </Pressable>
                        <Text style={styles.bold}>{qty}</Text>
                        <Pressable
                          style={styles.qtyBtn}
                          onPress={() => changeQty(item.id, 1)}
                        >
                          <Text style={styles.qtyBtnText}>+</Text>
                        </Pressable>
                      </View>

                      <Pressable
                        style={[
                          styles.primaryBtn,
                          item.stock === 0 && styles.disabledBtn,
                        ]}
                        disabled={item.stock === 0}
                        onPress={() => {
                          const res = buyAtkItem(item.id, qty);
                          Alert.alert(
                            res.ok ? "Berhasil" : "Gagal",
                            res.message,
                          );
                        }}
                      >
                        <Text style={styles.btnText}>
                          {item.stock === 0
                            ? "Stok Habis"
                            : `🛒 Beli ${qty}x (Rp ${(
                                item.price * qty
                              ).toLocaleString("id-ID")})`}
                        </Text>
                      </Pressable>
                    </>
                  ) : (
                    <View style={styles.rowGap}>
                      <Pressable
                        style={styles.restockBtn}
                        onPress={() => restockAtkItem(item.id, 5)}
                      >
                        <Text style={styles.restockText}>📦 +5 Restock</Text>
                      </Pressable>
                      <Pressable
                        style={styles.restockBtn}
                        onPress={() => restockAtkItem(item.id, 10)}
                      >
                        <Text style={styles.restockText}>📦 +10 Restock</Text>
                      </Pressable>
                    </View>
                  )}
                </View>
              );
            })}
          </View>
        )}

        {/* TAB CHAT & VOICE NOTE (DM STYLE) */}
        {tab === "chat" && (
          <View style={styles.gap12}>
            <View style={styles.chatTimeline}>
              {timeline.length === 0 ? (
                <Text style={styles.emptyTextCenter}>
                  Belum ada pesan di room ini. Kirim teks atau rekam voice note
                  di bawah.
                </Text>
              ) : (
                timeline.map((entry) => {
                  const isMine = entry.data.sender === senderRole;

                  if (entry.kind === "voice") {
                    return (
                      <VoiceBubble
                        key={entry.data.id}
                        item={entry.data}
                        isMine={isMine}
                        activeUri={activeUri}
                        onSelectPlay={setActiveUri}
                      />
                    );
                  }

                  return (
                    <View
                      key={entry.data.id}
                      style={[
                        styles.bubble,
                        isMine ? styles.bubbleMine : styles.bubbleOther,
                      ]}
                    >
                      <View style={styles.row}>
                        <Text
                          style={[
                            styles.bubbleSender,
                            isMine && styles.textMine,
                          ]}
                        >
                          💬 {entry.data.senderName}
                        </Text>
                        <Text
                          style={[
                            styles.timeText,
                            isMine && styles.timeTextMine,
                          ]}
                        >
                          {entry.data.timeLabel}
                        </Text>
                      </View>
                      <Text
                        style={[styles.chatBody, isMine && styles.textMine]}
                      >
                        {entry.data.text}
                      </Text>
                    </View>
                  );
                })
              )}
            </View>

            <View style={styles.card}>
              {!recorderState.isRecording ? (
                <Pressable style={styles.recordBtn} onPress={handleStartRecord}>
                  <Text style={styles.btnText}>🎙️ Rekam Voice Note</Text>
                </Pressable>
              ) : (
                <Pressable style={styles.stopBtn} onPress={handleStopRecord}>
                  <Text style={styles.btnText}>⏹ Stop & Kirim Voice Note</Text>
                </Pressable>
              )}

              <View style={styles.chatComposer}>
                <TextInput
                  style={[styles.input, styles.flex1]}
                  placeholder={`Tulis pesan sebagai ${senderRole}...`}
                  placeholderTextColor="#94A3B8"
                  value={chatInput}
                  onChangeText={setChatInput}
                />
                <Pressable style={styles.sendChatBtn} onPress={handleSendText}>
                  <Text style={styles.btnText}>➤ Kirim</Text>
                </Pressable>
              </View>
            </View>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

// 1.3 STYLESHEET SECTION
const styles = StyleSheet.create({
  flex: { flex: 1 },
  safeArea: { flex: 1, backgroundColor: "#FBF9F6" },
  container: { padding: 20, gap: 16 },
  roomHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#E7E2DA",
  },
  roomHeading: { flex: 1, minWidth: 0 },
  backBtn: {
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
    backgroundColor: "#F1F5F9",
  },
  backBtnText: { fontSize: 20, fontWeight: "800", color: "#18181B" },
  logoutBtn: {
    minWidth: 84,
    minHeight: 48,
    paddingHorizontal: 12,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
    backgroundColor: "#DC2626",
  },
  logoutText: { fontSize: 13, fontWeight: "800", color: "#FFFFFF" },
  roomTitle: { fontSize: 22, fontWeight: "800", color: "#18181B" },
  roomSub: { fontSize: 12, color: "#78716C", marginTop: 4, lineHeight: 18 },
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
  segBtnActive: { backgroundColor: "#FFFFFF" },
  segText: { fontSize: 12, fontWeight: "700", color: "#57534E" },
  segTextActive: { color: "#18181B" },
  gap12: { gap: 12 },
  card: {
    backgroundColor: "#FFFFFF",
    padding: 16,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#E7E2DA",
    gap: 10,
  },
  sectionTitle: { fontSize: 14, fontWeight: "800", color: "#18181B" },
  emptyText: { fontSize: 12, color: "#78716C", fontStyle: "italic" },
  emptyTextCenter: {
    fontSize: 13,
    color: "#78716C",
    fontStyle: "italic",
    textAlign: "center",
    paddingVertical: 20,
  },
  purchaseRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 10,
    borderRadius: 12,
    backgroundColor: "#FAF8F5",
    borderWidth: 1,
    borderColor: "#E7E2DA",
  },
  purchaseItem: { fontSize: 13, fontWeight: "700", color: "#18181B" },
  serviceRow: { flexDirection: "row", gap: 8 },
  chip: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E7E2DA",
    alignItems: "center",
    backgroundColor: "#FAF8F5",
  },
  chipActive: { backgroundColor: "#0D9488", borderColor: "#0D9488" },
  chipText: { fontSize: 12, fontWeight: "700", color: "#57534E" },
  chipTextActive: { color: "#FFFFFF" },
  primaryBtn: {
    backgroundColor: "#254EDB",
    paddingVertical: 12,
    borderRadius: 14,
    alignItems: "center",
  },
  tealBtn: {
    backgroundColor: "#0D9488",
    paddingVertical: 11,
    borderRadius: 12,
    alignItems: "center",
  },
  disabledBtn: { backgroundColor: "#A8A29E" },
  btnText: { color: "#FFFFFF", fontSize: 13, fontWeight: "700" },
  pickedBox: {
    backgroundColor: "#FAF8F5",
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#E7E2DA",
    gap: 10,
  },
  bold: { fontSize: 14, fontWeight: "700", color: "#18181B", flex: 1 },
  meta: { fontSize: 12, color: "#78716C" },
  statusText: { fontSize: 12, fontWeight: "700", color: "#0D9488" },
  timeText: { fontSize: 11, color: "#78716C", marginLeft: 8 },
  timeTextMine: { color: "#CCFBF1" },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  rowGap: { flexDirection: "row", gap: 8, marginTop: 4 },
  smallPrimary: {
    backgroundColor: "#254EDB",
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
  },
  smallTeal: {
    backgroundColor: "#0D9488",
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
  },
  smallBtnText: { color: "#FFFFFF", fontSize: 12, fontWeight: "700" },
  itemName: { fontSize: 15, fontWeight: "800", color: "#18181B" },
  stockText: { fontSize: 13, fontWeight: "800", color: "#0D9488" },
  qtyRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  qtyBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: "#EFECE6",
    alignItems: "center",
    justifyContent: "center",
  },
  qtyBtnText: { fontSize: 17, fontWeight: "800", color: "#18181B" },
  restockBtn: {
    flex: 1,
    backgroundColor: "#FFFBEB",
    borderWidth: 1,
    borderColor: "#FCD34D",
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: "center",
  },
  restockText: { color: "#B45309", fontSize: 12, fontWeight: "800" },
  recordBtn: {
    backgroundColor: "#E11D48",
    paddingVertical: 13,
    borderRadius: 14,
    alignItems: "center",
  },
  stopBtn: {
    backgroundColor: "#18181B",
    paddingVertical: 13,
    borderRadius: 14,
    alignItems: "center",
  },
  chatComposer: { flexDirection: "row", gap: 8, alignItems: "center" },
  flex1: { flex: 1 },
  input: {
    borderWidth: 1,
    borderColor: "#DDD6CC",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: "#18181B",
    backgroundColor: "#FAF8F5",
  },
  sendChatBtn: {
    backgroundColor: "#254EDB",
    paddingHorizontal: 15,
    paddingVertical: 11,
    borderRadius: 12,
  },
  chatTimeline: { gap: 10 },
  bubble: {
    maxWidth: "82%",
    padding: 12,
    borderRadius: 16,
    gap: 6,
  },
  bubbleMine: {
    alignSelf: "flex-end",
    backgroundColor: "#0D9488",
    borderBottomRightRadius: 4,
  },
  bubbleOther: {
    alignSelf: "flex-start",
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E7E2DA",
    borderBottomLeftRadius: 4,
  },
  bubbleSender: { fontSize: 12, fontWeight: "800", color: "#18181B" },
  chatBody: { fontSize: 14, color: "#18181B", lineHeight: 20 },
  textMine: { color: "#FFFFFF" },
  playBtn: {
    backgroundColor: "#18181B",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    alignSelf: "flex-start",
  },
  playBtnMine: { backgroundColor: "#FFFFFF" },
  playText: { color: "#FFFFFF", fontSize: 12, fontWeight: "700" },
  playTextMine: { color: "#0D9488" },
});
