import * as Notifications from "expo-notifications";
import { Slot, useRouter } from "expo-router";
import { useCallback, useEffect, useRef } from "react";
import { Platform } from "react-native";
import { AuthProvider } from "../context/AuthContext";

if (Platform.OS !== "web") {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

function RootNavigation() {
  const router = useRouter();
  const notificationListener = useRef<Notifications.EventSubscription | null>(
    null,
  );
  const responseListener = useRef<Notifications.EventSubscription | null>(null);

  const routeFromNotification = useCallback(
    (response: Notifications.NotificationResponse | null) => {
      if (!response) return;

      const data = response.notification.request.content.data as
        | { screen?: string }
        | undefined;

      if (data?.screen) {
        router.push(data.screen as any);
      } else {
        router.push("/client-home" as any);
      }
    },
    [router],
  );

  useEffect(() => {
    if (Platform.OS === "web") return;

    Notifications.getLastNotificationResponseAsync().then((response) => {
      if (response) {
        routeFromNotification(response);
      }
    });

    notificationListener.current =
      Notifications.addNotificationReceivedListener((notification) => {
        console.log("Foreground notification:", notification.request.content);
      });

    responseListener.current =
      Notifications.addNotificationResponseReceivedListener((response) => {
        routeFromNotification(response);
      });

    return () => {
      notificationListener.current?.remove();
      responseListener.current?.remove();
    };
  }, [routeFromNotification]);

  return <Slot />;
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <RootNavigation />
    </AuthProvider>
  );
}
