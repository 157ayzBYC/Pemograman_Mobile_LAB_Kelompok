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
import { useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import {
  UserRole,
  useFotocopy,
  VoiceNoteItem,
} from "@/context/fotocopy-context";

function VoiceBubble({
  item,
  activeUri,
  onSelectPlay,
}: {
  item: VoiceNoteItem;
  activeUri: string | null;
  onSelectPlay: (uri: string) => void;
}) {
  const player = useAudioPlayer(item.uri);
  const status = useAudioPlayerStatus(player);
  const isCurrentPlaying = activeUri === item.uri && status.playing;

  async function handleTogglePlay() {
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
    } catch {
      Alert.alert("Gagal Memutar", "Pesan suara tidak dapat diputar.");
    }
  }

  return (
    <View
      style={[
        styles.bubble,
        item.sender === "Client" ? styles.clientBubble : styles.adminBubble,
      ]}
    >
      <View style={styles.bubbleHeader}>
        <Text style={styles.senderText}>
          {item.sender} • {item.senderName}
        </Text>
        <Text style={styles.timeText}>{item.timeLabel}</Text>
      </View>

      <Pressable style={styles.playButton} onPress={handleTogglePlay}>
        <Text style={styles.playButtonText}>
          {isCurrentPlaying ? "⏸ Jeda" : "▶ Putar Voice Note"}
        </Text>
      </Pressable>

      <Text style={styles.uriText} numberOfLines={1}>
        {item.uri}
      </Text>
    </View>
  );
}

// 1.2 EXPORT DEFAULT FUNCTION
export default function ChatVoiceScreen() {
  const params = useLocalSearchParams<{ clientId?: string }>();
  const {
    currentRole,
    activeClientId,
    clientAccounts,
    voiceNotes,
    addVoiceNote,
  } = useFotocopy();

  // 2.1 STATE SECTION
  const [selectedRoomClientId, setSelectedRoomClientId] = useState<string>(
    params.clientId || activeClientId || clientAccounts[0]?.id || "cli-1",
  );
  const [senderRole, setSenderRole] = useState<UserRole>(
    currentRole ?? "Client",
  );
  const [activeUri, setActiveUri] = useState<string | null>(null);
  const [hasMicPermission, setHasMicPermission] = useState<boolean>(false);

  const recorder = useAudioRecorder({
    ...RecordingPresets.HIGH_QUALITY,
    directory: "document",
  });
  const recorderState = useAudioRecorderState(recorder);

  const activeRoomClient =
    clientAccounts.find((c) => c.id === selectedRoomClientId) ??
    clientAccounts[0];
  const roomMessages = voiceNotes.filter(
    (v) => v.clientId === selectedRoomClientId,
  );

  // 2.2 FUNCTION SECTION
  useEffect(() => {
    if (params.clientId) {
      setSelectedRoomClientId(params.clientId);
    }
  }, [params.clientId]);

  useEffect(() => {
    (async () => {
      try {
        const perm = await AudioModule.getRecordingPermissionsAsync();
        setHasMicPermission(perm.granted);
      } catch {
        setHasMicPermission(false);
      }
    })();
  }, []);

  async function ensureMicPermission(): Promise<boolean> {
    const perm = await AudioModule.requestRecordingPermissionsAsync();
    setHasMicPermission(perm.granted);
    if (!perm.granted) {
      Alert.alert(
        "Izin Mikrofon Ditolak",
        "Aktifkan izin mikrofon di pengaturan perangkat agar dapat mengirim voice note.",
      );
      return false;
    }
    return true;
  }

  async function startRecording() {
    try {
      const allowed = await ensureMicPermission();
      if (!allowed) return;

      setActiveUri(null);
      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      });

      await recorder.prepareToRecordAsync();
      recorder.record();
    } catch {
      Alert.alert("Gagal Merekam", "Mikrofon tidak dapat mulai merekam.");
    }
  }

  async function stopAndSendRecording() {
    try {
      await recorder.stop();
      const recordedUri = recorder.uri;

      if (!recordedUri) {
        Alert.alert("Kosong", "URI rekaman tidak ditemukan.");
        return;
      }

      addVoiceNote(selectedRoomClientId, senderRole, recordedUri);
    } catch {
      Alert.alert(
        "Gagal Menghentikan",
        "Terjadi kesalahan saat menyimpan rekaman.",
      );
    }
  }

  // 2.3 MAIN RENDER SECTION
  return (
    <SafeAreaView style={styles.safeArea} edges={["bottom"]}>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.title}>
          Room Voice Note: {activeRoomClient?.name ?? "Client"}
        </Text>
        <Text style={styles.subtitle}>
          Percakapan khusus (japri) antara Admin dan Client{" "}
          {activeRoomClient?.name}. Pesan di room lain tidak tercampur.
        </Text>

        {/* Admin dapat berpindah room antar Client */}
        {currentRole === "Admin" && (
          <View style={styles.roomSwitchBox}>
            <Text style={styles.roomSwitchLabel}>
              Pilih Room Client (Admin):
            </Text>
            <View style={styles.roomChips}>
              {clientAccounts.map((cli) => {
                const active = cli.id === selectedRoomClientId;
                return (
                  <Pressable
                    key={cli.id}
                    style={[styles.roomChip, active && styles.roomChipActive]}
                    onPress={() => setSelectedRoomClientId(cli.id)}
                  >
                    <Text
                      style={[
                        styles.roomChipText,
                        active && styles.roomChipTextActive,
                      ]}
                    >
                      {cli.name}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        )}

        <View style={styles.statusBox}>
          <Text style={styles.statusLabel}>Status Izin Mikrofon:</Text>
          <Text
            style={[
              styles.statusValue,
              { color: hasMicPermission ? "#15803D" : "#B91C1C" },
            ]}
          >
            {hasMicPermission ? "Diizinkan (Granted)" : "Belum Diizinkan"}
          </Text>
        </View>

        <View style={styles.roleRow}>
          <Pressable
            style={[
              styles.roleButton,
              senderRole === "Client" && styles.roleButtonActive,
            ]}
            onPress={() => setSenderRole("Client")}
          >
            <Text
              style={[
                styles.roleText,
                senderRole === "Client" && styles.roleTextActive,
              ]}
            >
              Kirim sebagai: {activeRoomClient?.name ?? "Client"}
            </Text>
          </Pressable>

          <Pressable
            style={[
              styles.roleButton,
              senderRole === "Admin" && styles.roleButtonActiveAdmin,
            ]}
            onPress={() => setSenderRole("Admin")}
          >
            <Text
              style={[
                styles.roleText,
                senderRole === "Admin" && styles.roleTextActive,
              ]}
            >
              Kirim sebagai: Admin
            </Text>
          </Pressable>
        </View>

        {!recorderState.isRecording ? (
          <Pressable style={styles.recordButton} onPress={startRecording}>
            <Text style={styles.actionText}>
              🎙 Mulai Rekam di Room {activeRoomClient?.name} ({senderRole})
            </Text>
          </Pressable>
        ) : (
          <Pressable style={styles.stopButton} onPress={stopAndSendRecording}>
            <Text style={styles.actionText}>
              ⏹ Stop & Kirim ke Room {activeRoomClient?.name}
            </Text>
          </Pressable>
        )}

        <View style={styles.chatList}>
          <Text style={styles.sectionTitle}>
            Riwayat Voice Note Room ({roomMessages.length})
          </Text>

          {roomMessages.length === 0 ? (
            <Text style={styles.emptyText}>
              Belum ada pesan suara di room {activeRoomClient?.name}.
            </Text>
          ) : (
            roomMessages.map((item) => (
              <VoiceBubble
                key={item.id}
                item={item}
                activeUri={activeUri}
                onSelectPlay={(uri) => setActiveUri(uri)}
              />
            ))
          )}
        </View>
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
  roomSwitchBox: {
    backgroundColor: "#FFFFFF",
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    gap: 8,
  },
  roomSwitchLabel: { fontSize: 12, fontWeight: "700", color: "#334155" },
  roomChips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  roomChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: "#CBD5E1",
    backgroundColor: "#F8FAFC",
  },
  roomChipActive: { backgroundColor: "#1E3A8A", borderColor: "#1E3A8A" },
  roomChipText: { fontSize: 12, fontWeight: "700", color: "#334155" },
  roomChipTextActive: { color: "#FFFFFF" },
  statusBox: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  statusLabel: { fontSize: 13, fontWeight: "600", color: "#334155" },
  statusValue: { fontSize: 13, fontWeight: "700" },
  roleRow: { flexDirection: "row", gap: 8 },
  roleButton: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#CBD5E1",
    backgroundColor: "#FFFFFF",
    alignItems: "center",
  },
  roleButtonActive: { backgroundColor: "#1E3A8A", borderColor: "#1E3A8A" },
  roleButtonActiveAdmin: { backgroundColor: "#0F766E", borderColor: "#0F766E" },
  roleText: { fontSize: 13, fontWeight: "700", color: "#334155" },
  roleTextActive: { color: "#FFFFFF" },
  recordButton: {
    backgroundColor: "#DC2626",
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: "center",
  },
  stopButton: {
    backgroundColor: "#0F172A",
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: "center",
  },
  actionText: { color: "#FFFFFF", fontWeight: "700", fontSize: 14 },
  chatList: { marginTop: 8, gap: 10 },
  sectionTitle: { fontSize: 16, fontWeight: "700", color: "#0F172A" },
  emptyText: { fontSize: 13, color: "#64748B", fontStyle: "italic" },
  bubble: { padding: 14, borderRadius: 12, borderWidth: 1, gap: 8 },
  clientBubble: { backgroundColor: "#EFF6FF", borderColor: "#BFDBFE" },
  adminBubble: { backgroundColor: "#F0FDFA", borderColor: "#99F6E4" },
  bubbleHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  senderText: { fontSize: 14, fontWeight: "800", color: "#0F172A" },
  timeText: { fontSize: 12, color: "#64748B" },
  playButton: {
    backgroundColor: "#1E293B",
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 8,
    alignSelf: "flex-start",
  },
  playButtonText: { color: "#FFFFFF", fontWeight: "700", fontSize: 13 },
  uriText: { fontSize: 11, color: "#475569" },
});
