import { StyleSheet } from "react-native";
import { screenBg } from "@/lib/ui";
import { CARD, RED, INK } from "./theme";

export const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: screenBg() },
  row: { flexDirection: "row", alignItems: "center" },
  rowBetween: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  badge: { position: "absolute", top: -4, end: -4, minWidth: 16, height: 16, borderRadius: 8, backgroundColor: "#FFB800", alignItems: "center", justifyContent: "center", paddingHorizontal: 3 },
  weekLabel: { flex: 1, textAlign: "center", fontSize: 10, color: INK, fontFamily: "Cairo_700Bold" },
  nextCard: { backgroundColor: CARD, borderRadius: 24, padding: 14 },
  tile: { flex: 1, backgroundColor: screenBg(), borderRadius: 18, padding: 12 },
  alarmRow: { backgroundColor: CARD, borderRadius: 22, paddingHorizontal: 16, paddingVertical: 14 },
  fade: { position: "absolute", left: 0, right: 0, bottom: 0, height: 200 },
  fab: {
    position: "absolute",
    alignSelf: "center",
    bottom: 104,
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: RED,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: RED,
    shadowOpacity: 0.45,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 14,
  },
});