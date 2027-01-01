import "../utils/notifications";

import * as Notifications from "expo-notifications";
import { Slot, usePathname, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useLayoutEffect, useRef } from "react";
import { Platform } from "react-native";

import { AuthProvider } from "../context/AuthContext";
import { FotocopyProvider } from "../context/fotocopy-context";
import { ThemeProvider, useTheme } from "../context/ThemeContext";

type NotificationScreen =
  | "/"
  | "/client-home"
  | "/admin-home"
  | "/notif-test";

function isNotificationScreen(screen: unknown): screen is NotificationScreen {
  return (
    screen === "/" ||
    screen === "/client-home" ||
    screen === "/admin-home" ||
    screen === "/notif-test"
  );
}

function RootNavigation() {
  const { theme } = useTheme();
  const router = useRouter();
  const pathname = usePathname();
  const handledNotificationIds = useRef(new Set<string>());
  const initialPathname = useRef(pathname);
  const currentPathname = useRef(pathname);

  useLayoutEffect(() => {
    currentPathname.current = pathname;
  }, [pathname]);

  const routeFromNotification = useCallback(
    async (response: Notifications.NotificationResponse) => {
      const request = response.notification.request;
      if (handledNotificationIds.current.has(request.identifier)) return;

      handledNotificationIds.current.add(request.identifier);
      const screen = request.content.data?.screen;

      if (isNotificationScreen(screen)) {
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
      <Slot />
    </>
  );
}

export default function RootLayout() {
  const colorScheme = useColorScheme();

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
