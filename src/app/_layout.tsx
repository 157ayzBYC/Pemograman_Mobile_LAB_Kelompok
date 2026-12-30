import "../utils/notifications";

import * as Notifications from "expo-notifications";
import { Stack, usePathname, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useLayoutEffect, useRef } from "react";
import { Platform } from "react-native";

import { AuthProvider } from "../context/AuthContext";
import { FotocopyProvider, useFotocopy } from "../context/fotocopy-context";
import { ThemeProvider, useTheme } from "../context/ThemeContext";
import {
  ensureLocalNotificationPermissionsAsync,
  NotificationScreen,
  NotificationTab,
  NotificationTargetRole,
} from "../utils/notifications";

function isNotificationScreen(screen: unknown): screen is NotificationScreen {
  return (
    screen === "/" ||
    screen === "/client-home" ||
    screen === "/admin-home" ||
    screen === "/client-room" ||
    screen === "/notif-test"
  );
}

function isNotificationTab(tab: unknown): tab is NotificationTab {
  return tab === "dokumen" || tab === "atk" || tab === "chat";
}

function isNotificationTargetRole(
  role: unknown,
): role is NotificationTargetRole {
  return role === "Client" || role === "Admin";
}

function RootNavigation() {
  const { theme } = useTheme();
  const { loginAsAdmin, loginAsClient } = useFotocopy();
  const router = useRouter();
  const pathname = usePathname();
  const handledNotificationIds = useRef(new Set<string>());
  const initialPathname = useRef(pathname);
  const currentPathname = useRef(pathname);
  const loginAsAdminRef = useRef(loginAsAdmin);
  const loginAsClientRef = useRef(loginAsClient);

  useLayoutEffect(() => {
    currentPathname.current = pathname;
    loginAsAdminRef.current = loginAsAdmin;
    loginAsClientRef.current = loginAsClient;
  }, [pathname, loginAsAdmin, loginAsClient]);

  const routeFromNotification = useCallback(
    async (response: Notifications.NotificationResponse) => {
      const request = response.notification.request;
      if (handledNotificationIds.current.has(request.identifier)) return;

      handledNotificationIds.current.add(request.identifier);
      const data = request.content.data;
      const screen = data?.screen;
      const targetRole = data?.targetRole;
      const clientId =
        typeof data?.clientId === "string" && data.clientId.length > 0
          ? data.clientId
          : undefined;
      const adminName =
        typeof data?.adminName === "string" && data.adminName.trim().length > 0
          ? data.adminName.trim()
          : undefined;
      const tab = data?.tab;

      if (isNotificationTargetRole(targetRole)) {
        if (targetRole === "Admin") {
          loginAsAdminRef.current(adminName);
        } else if (clientId) {
          loginAsClientRef.current(clientId);
        }
      }

      if (screen === "/client-room") {
        const nextParams: Record<string, string> = {
          notifId: request.identifier,
        };
        if (clientId) nextParams.clientId = clientId;
        if (isNotificationTab(tab)) nextParams.tab = tab;

        router.replace({
          pathname: "/client-room",
          params: nextParams,
        });
      } else if (screen === "/admin-home" || screen === "/client-home") {
        router.replace(screen);
      } else if (isNotificationScreen(screen)) {
        router.push(screen);
      } else {
        console.warn("Ignoring notification with invalid screen:", screen);
      }

      try {
        await Notifications.clearLastNotificationResponseAsync();
      } catch (error) {
        console.warn("Unable to clear the last notification response:", error);
      }
    },
    [router],
  );

  useEffect(() => {
    if (Platform.OS === "web") return;

    void ensureLocalNotificationPermissionsAsync();

    let isActive = true;
    const receivedListener = Notifications.addNotificationReceivedListener(
      (notification) => {
        console.log("Foreground notification:", notification.request.content);
      },
    );
    const responseListener =
      Notifications.addNotificationResponseReceivedListener((response) => {
        if (isActive) void routeFromNotification(response);
      });

    Notifications.getLastNotificationResponseAsync()
      .then((response) => {
        if (!isActive || !response) return;

        if (
          initialPathname.current !== "/" ||
          currentPathname.current !== initialPathname.current
        ) {
          Notifications.clearLastNotificationResponseAsync().catch((error) => {
            console.warn("Unable to clear a stale notification response:", error);
          });
          return;
        }

        void routeFromNotification(response);
      })
      .catch((error) => {
        console.error("Unable to get the last notification response:", error);
      });

    return () => {
      isActive = false;
      receivedListener.remove();
      responseListener.remove();
    };
  }, [routeFromNotification]);

  return (
    <>
      <StatusBar style={theme === "dark" ? "light" : "dark"} />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" options={{ title: "PrintEase Studio" }} />
        <Stack.Screen
          name="(auth)/login"
          options={{ title: "Masuk / Daftar" }}
        />
        <Stack.Screen name="client-home" options={{ title: "Beranda Client" }} />
        <Stack.Screen name="admin-home" options={{ title: "Beranda Admin" }} />
        <Stack.Screen name="client-room" options={{ title: "Room Chat" }} />
        <Stack.Screen
          name="notif-test"
          options={{ title: "Tes Notifikasi" }}
        />
        <Stack.Screen name="atk" options={{ title: "Katalog ATK" }} />
        <Stack.Screen name="document" options={{ title: "Kirim Dokumen" }} />
        <Stack.Screen
          name="chat-voice"
          options={{ title: "Chat & Voice Note" }}
        />
        <Stack.Screen name="print" options={{ title: "Print Dokumen" }} />
        <Stack.Screen name="explore" options={{ title: "Explore" }} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <FotocopyProvider>
          <RootNavigation />
        </FotocopyProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
