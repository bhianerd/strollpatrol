import { StatusBar } from "expo-status-bar";
import { View, StyleSheet } from "react-native";
import { WebView } from "react-native-webview";
import html from "./assets/prototype-html";

// Stroll Patrol v0.6 prototype: the clickable week, played on the phone.
// Nothing here sends a real message; Juniper and Rowan are scripted.
export default function App() {
  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <WebView
        originWhitelist={["*"]}
        source={{ html }}
        style={styles.web}
        bounces={false}
        allowsBackForwardNavigationGestures={false}
        contentInsetAdjustmentBehavior="never"
        setSupportMultipleWindows={false}
        onShouldStartLoadWithRequest={(r) => r.url === "about:blank" || r.url.startsWith("data:")}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#ffffff" },
  web: { flex: 1, backgroundColor: "#ffffff" },
});
