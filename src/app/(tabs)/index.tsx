import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { WebView, WebViewMessageEvent } from "react-native-webview";
import * as ImagePicker from "expo-image-picker";
import Ionicons from "@expo/vector-icons/Ionicons";
import {
  formatNiceDate,
  ListOption,
  loadSavedLists,
  loadSavedPins,
  MemoryPin,
  saveListsToStorage,
  savePinsToStorage,
} from "../../lib/memoryStorage";
import { buildMapHtml } from "../../lib/leafletHTML";

export default function Index() {
  const webViewRef = useRef<WebView>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const mapHtmlRef = useRef(buildMapHtml());

  const [lists, setLists] = useState<ListOption[]>(() => loadSavedLists());
  const [pins, setPins] = useState<MemoryPin[]>(() => loadSavedPins());
  const [mapReady, setMapReady] = useState(false);

  const [selectedFilter, setSelectedFilter] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");

  const [newListModalVisible, setNewListModalVisible] = useState(false);
  const [newListName, setNewListName] = useState("");
  const [newListColor, setNewListColor] = useState("#1a73e8");

  const [modalVisible, setModalVisible] = useState(false);
  const [editingPinId, setEditingPinId] = useState<string | null>(null);
  const [pendingCoord, setPendingCoord] = useState<{ lat: number; lng: number } | null>(null);
  const [addressLabel, setAddressLabel] = useState("Dropped pin · address appears here");
  const [activePin, setActivePin] = useState<MemoryPin | null>(null);
  const [moveMenuOpen, setMoveMenuOpen] = useState(false);

  const [title, setTitle] = useState("");
  const [titleFocused, setTitleFocused] = useState(false);
  const [date, setDate] = useState(formatNiceDate(new Date()));
  const [selectedList, setSelectedList] = useState<ListOption>(() => loadSavedLists()[0]);
  const [listDropdownOpen, setListDropdownOpen] = useState(false);
  const [description, setDescription] = useState("");
  const [imageUri, setImageUri] = useState<string | null>(null);

  const getListOption = (name: string) => lists.find((l) => l.name === name) || lists[0];

  const postToMap = useCallback((payloadObj: Record<string, unknown>) => {
    const payload = JSON.stringify(payloadObj);
    if (Platform.OS === "web") iframeRef.current?.contentWindow?.postMessage(payload, "*");
    else webViewRef.current?.postMessage(payload);
  }, []);

  useEffect(() => savePinsToStorage(pins), [pins]);
  useEffect(() => saveListsToStorage(lists), [lists]);

  useEffect(() => {
    if (!mapReady) return;
    const colors = Object.fromEntries(lists.map((l) => [l.name, l.color]));
    postToMap({ type: "SET_LIST_COLORS", colors });
    postToMap({ type: "SYNC_PINS", pins });

    const q = searchQuery.trim().toLowerCase();
    const visibleIds = pins
      .filter((p) => {
        const matchList = selectedFilter === "All" || p.list === selectedFilter;
        const matchSearch =
          !q ||
          [p.title, p.description, p.list, p.address].some((s) =>
            s.toLowerCase().includes(q)
          );
        return matchList && matchSearch;
      })
      .map((p) => p.id);

    postToMap({ type: "SET_VISIBLE_IDS", ids: visibleIds });
  }, [mapReady, pins, lists, selectedFilter, searchQuery, postToMap]);

  const fetchAddress = async (lat: number, lng: number) => {
    setAddressLabel(`Dropped pin · ${lat.toFixed(4)}, ${lng.toFixed(4)}`);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}`,
        { headers: { "Accept-Language": "en" } }
      );
      const data = await res.json();
      if (data?.display_name) {
        setAddressLabel(`Dropped pin · ${data.display_name.split(",").slice(0, 2).join(",").trim()}`);
      }
    } catch (_) {}
  };

  const handleMapMessage = useCallback(
    (rawData: unknown) => {
      try {
        const data = typeof rawData === "string" ? JSON.parse(rawData) : rawData;
        if (!data || typeof data !== "object") return;
        if (data.type === "MAP_READY") setMapReady(true);
        else if (data.type === "MAP_CLICK" && typeof data.lat === "number" && typeof data.lng === "number") {
          setActivePin(null);
          setMoveMenuOpen(false);
          setEditingPinId(null);
          setPendingCoord({ lat: data.lat, lng: data.lng });
          setTitle("");
          setDate(formatNiceDate(new Date()));
          setSelectedList(selectedFilter !== "All" ? getListOption(selectedFilter) : lists[0]);
          setListDropdownOpen(false);
          setDescription("");
          setImageUri(null);
          setModalVisible(true);
          fetchAddress(data.lat, data.lng);
        } else if (data.type === "SELECT_PIN" && typeof data.id === "string") {
          setPins((current) => {
            setActivePin(current.find((p) => p.id === data.id) ?? null);
            setMoveMenuOpen(false);
            return current;
          });
        }
      } catch (_) {}
    },
    [lists, selectedFilter]
  );

  useEffect(() => {
    if (Platform.OS !== "web") return;
    const onMessage = (e: MessageEvent) => handleMapMessage(e.data);
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [handleMapMessage]);

  const pickImage = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.6,
      base64: Platform.OS === "web",
    });
    if (!res.canceled && res.assets[0]) {
      const a = res.assets[0];
      setImageUri(Platform.OS === "web" && a.base64 ? `data:${a.mimeType || "image/jpeg"};base64,${a.base64}` : a.uri);
    }
  };

  const handleCancel = () => {
    setModalVisible(false);
    setPendingCoord(null);
    setEditingPinId(null);
    setListDropdownOpen(false);
    postToMap({ type: "CLEAR_DRAFT" });
  };

  const handleSavePin = () => {
    const existing = editingPinId ? pins.find((p) => p.id === editingPinId) : null;
    const coord = pendingCoord || (existing ? { lat: existing.lat, lng: existing.lng } : null);
    if (!coord) return;

    const savedPin: MemoryPin = {
      id: existing ? existing.id : Date.now().toString(),
      lat: coord.lat,
      lng: coord.lng,
      address: existing ? existing.address : addressLabel.replace(/^Dropped pin ·\s*/, ""),
      title: title.trim() || "Untitled memory",
      date: date.trim() || formatNiceDate(new Date()),
      list: selectedList.name,
      description: description.trim(),
      imageUri,
    };

    setPins((prev) => (existing ? prev.map((p) => (p.id === existing.id ? savedPin : p)) : [...prev, savedPin]));
    postToMap({ type: "UPSERT_PIN", pin: savedPin, focus: true });
    setModalVisible(false);
    setPendingCoord(null);
    setEditingPinId(null);
    setListDropdownOpen(false);
    setActivePin(savedPin);
  };

  const handleCreateList = () => {
    const trimmed = newListName.trim();
    if (!trimmed) return;
    if (!lists.some((l) => l.name.toLowerCase() === trimmed.toLowerCase())) {
      setLists((prev) => [...prev, { name: trimmed, color: newListColor, icon: "bookmark" }]);
      setSelectedFilter(trimmed);
    }
    setNewListName("");
    setNewListModalVisible(false);
  };

  const handleEditActivePin = () => {
    if (!activePin) return;
    setEditingPinId(activePin.id);
    setPendingCoord({ lat: activePin.lat, lng: activePin.lng });
    setAddressLabel(activePin.address || "Saved pin");
    setTitle(activePin.title);
    setDate(activePin.date);
    setSelectedList(getListOption(activePin.list));
    setListDropdownOpen(false);
    setDescription(activePin.description);
    setImageUri(activePin.imageUri);
    setMoveMenuOpen(false);
    setActivePin(null);
    setModalVisible(true);
  };

  const handleMovePinToList = (target: ListOption) => {
    if (!activePin) return;
    const updated = { ...activePin, list: target.name };
    setPins((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    setActivePin(updated);
    setMoveMenuOpen(false);
    postToMap({ type: "UPSERT_PIN", pin: updated, focus: false });
  };

  const handleSharePin = async () => {
    if (!activePin) return;
    await Share.share({
      message: `${activePin.title} (${activePin.list} · ${activePin.date})${activePin.description ? `\n${activePin.description}` : ""}`,
    });
  };

  const handleDeletePin = () => {
    if (!activePin) return;
    const id = activePin.id;
    setPins((prev) => prev.filter((p) => p.id !== id));
    postToMap({ type: "DELETE_PIN", id });
    setActivePin(null);
    setMoveMenuOpen(false);
  };

  const activeListOption = activePin ? getListOption(activePin.list) : lists[0];

  return (
    <View style={styles.container}>
      {Platform.OS === "web" ? (
        <iframe
          ref={iframeRef}
          srcDoc={mapHtmlRef.current}
          onLoad={() => setMapReady(true)}
          style={{ border: "none", width: "100%", height: "100%" }}
          title="Interactive Map"
        />
      ) : (
        <WebView
          ref={webViewRef}
          originWhitelist={["*"]}
          source={{ html: mapHtmlRef.current }}
          style={styles.map}
          javaScriptEnabled
          domStorageEnabled
          onLoadEnd={() => setMapReady(true)}
          onMessage={(e: WebViewMessageEvent) => handleMapMessage(e.nativeEvent.data)}
        />
      )}

      {!activePin && (
        <View style={styles.topChrome} pointerEvents="box-none">
          <View style={styles.searchPill}>
            <Ionicons name="search" size={20} color="#5f6368" />
            <TextInput
              style={styles.searchInput}
              placeholder="Search your memories"
              placeholderTextColor="#5f6368"
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
            {searchQuery.length > 0 && (
              <Pressable onPress={() => setSearchQuery("")}>
                <Ionicons name="close-circle" size={18} color="#9aa0a6" />
              </Pressable>
            )}
            <View style={styles.profileBadge}>
              <Ionicons name="person" size={18} color="#ffffff" />
            </View>
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow} keyboardShouldPersistTaps="handled">
            <Pressable style={[styles.chip, selectedFilter === "All" && styles.chipActiveAll]} onPress={() => setSelectedFilter("All")}>
              <Text style={[styles.chipText, selectedFilter === "All" && styles.chipTextActiveAll]}>All</Text>
            </Pressable>
            {lists.map((item) => {
              const active = selectedFilter === item.name;
              return (
                <Pressable key={item.name} style={[styles.chip, active && styles.chipSelected]} onPress={() => setSelectedFilter(active ? "All" : item.name)}>
                  <Ionicons name={item.icon} size={15} color={item.color} />
                  <Text style={styles.chipText}>{item.name}</Text>
                </Pressable>
              );
            })}
            <Pressable style={styles.chip} onPress={() => setNewListModalVisible(true)}>
              <Text style={styles.newChipText}>+ New</Text>
            </Pressable>
          </ScrollView>

          <View style={styles.layersRow} pointerEvents="box-none">
            <Pressable style={styles.circleControl} onPress={() => postToMap({ type: "TOGGLE_LAYER" })}>
              <Ionicons name="layers-outline" size={20} color="#3c4043" />
            </Pressable>
          </View>
        </View>
      )}

      {!activePin && (
        <>
          <View style={styles.bottomLeftPill} pointerEvents="none">
            <Text style={styles.bottomLeftText}>Tap the map to drop a pin</Text>
          </View>
          <View style={styles.bottomRightStack} pointerEvents="box-none">
            <Pressable style={styles.circleControl} onPress={() => postToMap({ type: "RECENTER" })}>
              <Ionicons name="locate" size={22} color="#3c4043" />
            </Pressable>
            <Pressable style={styles.fabPlus} onPress={() => postToMap({ type: "DROP_AT_CENTER" })}>
              <Ionicons name="add" size={28} color="#ffffff" />
            </Pressable>
          </View>
        </>
      )}

      {activePin && !modalVisible && (
        <>
          <Pressable style={styles.backButton} onPress={() => { setActivePin(null); setMoveMenuOpen(false); }}>
            <Ionicons name="chevron-back" size={22} color="#1f2937" />
          </Pressable>
          <View style={styles.savedSheet}>
            <View style={styles.handle} />
            <ScrollView contentContainerStyle={styles.savedBody} showsVerticalScrollIndicator={false}>
              <Text style={styles.savedTitle}>{activePin.title}</Text>
              <View style={styles.savedMetaRow}>
                <Ionicons name={activeListOption.icon} size={15} color={activeListOption.color} />
                <Text style={styles.savedMetaText}>{activePin.list} · {activePin.date}</Text>
              </View>
              <View style={styles.actionRow}>
                <Pressable style={styles.actionChip} onPress={handleEditActivePin}>
                  <Ionicons name="pencil" size={15} color="#1a73e8" />
                  <Text style={[styles.actionChipText, { color: "#1a73e8" }]}>Edit</Text>
                </Pressable>
                <Pressable style={styles.actionChip} onPress={() => setMoveMenuOpen((v) => !v)}>
                  <Ionicons name="bookmark-outline" size={15} color="#1a73e8" />
                  <Text style={[styles.actionChipText, { color: "#1a73e8" }]}>Move</Text>
                </Pressable>
                <Pressable style={styles.actionChip} onPress={handleSharePin}>
                  <Ionicons name="share-social-outline" size={15} color="#1a73e8" />
                  <Text style={[styles.actionChipText, { color: "#1a73e8" }]}>Share</Text>
                </Pressable>
                <Pressable style={styles.actionChip} onPress={handleDeletePin}>
                  <Ionicons name="trash-outline" size={15} color="#dc2626" />
                  <Text style={[styles.actionChipText, { color: "#dc2626" }]}>Delete</Text>
                </Pressable>
              </View>
              {moveMenuOpen && (
                <View style={styles.moveMenu}>
                  {lists.map((item) => (
                    <Pressable key={item.name} style={styles.moveOption} onPress={() => handleMovePinToList(item)}>
                      <View style={[styles.smallBadge, { backgroundColor: item.color }]}>
                        <Ionicons name={item.icon} size={13} color="#ffffff" />
                      </View>
                      <Text style={styles.moveOptionText}>{item.name}</Text>
                    </Pressable>
                  ))}
                </View>
              )}
              <View style={styles.divider} />
              <View style={styles.polaroidCard}>
                <View style={styles.polaroidImageBox}>
                  {activePin.imageUri ? <Image source={{ uri: activePin.imageUri }} style={styles.polaroidImage} /> : <Ionicons name="image-outline" size={44} color="#6b7280" />}
                </View>
                <Text style={styles.polaroidDate}>{activePin.date}</Text>
              </View>
              {!!activePin.description && <Text style={styles.savedDescription}>{activePin.description}</Text>}
            </ScrollView>
          </View>
        </>
      )}

      <Modal visible={newListModalVisible} animationType="fade" transparent onRequestClose={() => setNewListModalVisible(false)}>
        <View style={styles.centerBackdrop}>
          <View style={styles.newListCard}>
            <Text style={styles.newListTitle}>New list</Text>
            <TextInput style={styles.input} placeholder="List name (e.g. Food spots)" placeholderTextColor="#9ca3af" value={newListName} onChangeText={setNewListName} />
            <View style={styles.colorRow}>
              {["#22a055", "#e11d48", "#1a73e8", "#eab308", "#8b5cf6"].map((hex) => (
                <Pressable key={hex} style={[styles.colorDot, { backgroundColor: hex }, newListColor === hex && styles.colorDotSelected]} onPress={() => setNewListColor(hex)} />
              ))}
            </View>
            <View style={styles.actions}>
              <Pressable style={styles.cancelBtn} onPress={() => setNewListModalVisible(false)}><Text style={styles.cancelText}>Cancel</Text></Pressable>
              <Pressable style={styles.saveBtn} onPress={handleCreateList}><Text style={styles.saveText}>Add</Text></Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={modalVisible} animationType="slide" transparent onRequestClose={handleCancel}>
        <View style={styles.modalBackdrop}>
          <Pressable style={styles.topDismissArea} onPress={handleCancel} />
          <View style={styles.sheet}>
            <View style={styles.handle} />
            <ScrollView contentContainerStyle={styles.formBody} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
              <Text style={styles.sheetTitle}>{editingPinId ? "Edit memory" : "Add memory"}</Text>
              <Text style={styles.sheetSubtitle} numberOfLines={1}>{addressLabel}</Text>

              <Text style={[styles.label, titleFocused && styles.labelFocused]}>Title</Text>
              <TextInput style={[styles.input, titleFocused && styles.inputFocused]} placeholder="The bench by the river" placeholderTextColor="#9ca3af" value={title} onChangeText={setTitle} onFocus={() => setTitleFocused(true)} onBlur={() => setTitleFocused(false)} />

              <Text style={styles.label}>Date</Text>
              <TextInput style={styles.input} placeholder="Dec 9, 2026" placeholderTextColor="#9ca3af" value={date} onChangeText={setDate} />

              <Text style={styles.label}>List</Text>
              <Pressable style={styles.selectBox} onPress={() => setListDropdownOpen((v) => !v)}>
                <View style={styles.selectLeft}>
                  <View style={[styles.listBadge, { backgroundColor: selectedList.color }]}><Ionicons name={selectedList.icon} size={16} color="#ffffff" /></View>
                  <Text style={styles.selectText}>{selectedList.name}</Text>
                </View>
                <Ionicons name={listDropdownOpen ? "chevron-up" : "chevron-down"} size={18} color="#4b5563" />
              </Pressable>
              {listDropdownOpen && (
                <View style={styles.dropdownMenu}>
                  {lists.map((item) => (
                    <Pressable key={item.name} style={[styles.dropdownItem, item.name === selectedList.name && styles.dropdownItemActive]} onPress={() => { setSelectedList(item); setListDropdownOpen(false); }}>
                      <View style={[styles.listBadge, { backgroundColor: item.color }]}><Ionicons name={item.icon} size={15} color="#ffffff" /></View>
                      <Text style={styles.selectText}>{item.name}</Text>
                    </Pressable>
                  ))}
                </View>
              )}

              <Text style={styles.label}>Description</Text>
              <TextInput style={[styles.input, styles.textArea]} placeholder="What made this place matter?" placeholderTextColor="#9ca3af" value={description} onChangeText={setDescription} multiline />

              <Text style={styles.label}>Photo</Text>
              <View style={styles.photoRow}>
                <View style={styles.photoPreviewBox}>
                  {imageUri ? <Image source={{ uri: imageUri }} style={styles.photoSquare} /> : <Ionicons name="image-outline" size={28} color="#6b7280" />}
                </View>
                <Pressable style={styles.addPhotoBox} onPress={pickImage}>
                  <Ionicons name="add" size={22} color="#1a73e8" />
                  <Text style={styles.addPhotoText}>{imageUri ? "Change" : "Add photo"}</Text>
                </Pressable>
                <Text style={styles.photoHelperText}>Cropped to a square and saved on this phone</Text>
              </View>

              <View style={styles.actions}>
                <Pressable style={styles.cancelBtn} onPress={handleCancel}><Text style={styles.cancelText}>Cancel</Text></Pressable>
                <Pressable style={styles.saveBtn} onPress={handleSavePin}><Text style={styles.saveText}>Save</Text></Pressable>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fbfbfb" },
  map: { flex: 1 },
  topChrome: { position: "absolute", top: 14, left: 14, right: 14, zIndex: 10 },
  searchPill: { flexDirection: "row", alignItems: "center", backgroundColor: "#ffffff", borderRadius: 999, paddingLeft: 16, paddingRight: 8, paddingVertical: 7, gap: 10, elevation: 5 },
  searchInput: { flex: 1, fontSize: 15, color: "#202124", paddingVertical: 2 },
  profileBadge: { width: 34, height: 34, borderRadius: 17, backgroundColor: "#1a73e8", alignItems: "center", justifyContent: "center" },
  chipsRow: { paddingTop: 10, paddingBottom: 4, gap: 8, alignItems: "center" },
  chip: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: "#ffffff", paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, elevation: 3 },
  chipActiveAll: { backgroundColor: "#d3e3fd" },
  chipSelected: { borderWidth: 1.5, borderColor: "#1a73e8" },
  chipText: { fontSize: 13.5, fontWeight: "500", color: "#202124" },
  chipTextActiveAll: { color: "#041e49", fontWeight: "600" },
  newChipText: { fontSize: 13.5, fontWeight: "600", color: "#1a73e8" },
  layersRow: { alignItems: "flex-end", marginTop: 8 },
  circleControl: { width: 44, height: 44, borderRadius: 22, backgroundColor: "#ffffff", alignItems: "center", justifyContent: "center", elevation: 5 },
  bottomLeftPill: { position: "absolute", bottom: 16, left: 16, backgroundColor: "rgba(33, 37, 41, 0.88)", paddingHorizontal: 16, paddingVertical: 11, borderRadius: 10, zIndex: 10 },
  bottomLeftText: { color: "#ffffff", fontSize: 13.5, fontWeight: "500" },
  bottomRightStack: { position: "absolute", bottom: 16, right: 16, alignItems: "center", gap: 12, zIndex: 10 },
  fabPlus: { width: 54, height: 54, borderRadius: 16, backgroundColor: "#1a73e8", alignItems: "center", justifyContent: "center", elevation: 6 },
  backButton: { position: "absolute", top: 16, left: 16, width: 42, height: 42, borderRadius: 21, backgroundColor: "#ffffff", alignItems: "center", justifyContent: "center", elevation: 6, zIndex: 10 },
  savedSheet: { position: "absolute", left: 0, right: 0, bottom: 0, height: "62%", backgroundColor: "#ffffff", borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingTop: 10, elevation: 16 },
  savedBody: { paddingHorizontal: 20, paddingBottom: 28 },
  savedTitle: { fontSize: 22, fontWeight: "600", color: "#1f2937" },
  savedMetaRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 6, marginBottom: 14 },
  savedMetaText: { fontSize: 13, color: "#4b5563", fontWeight: "500" },
  actionRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 6 },
  actionChip: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5, paddingVertical: 8, paddingHorizontal: 6, borderRadius: 999, borderWidth: 1, borderColor: "#d1d5db", backgroundColor: "#ffffff" },
  actionChipText: { fontSize: 12, fontWeight: "600" },
  moveMenu: { marginTop: 10, borderWidth: 1, borderColor: "#e5e7eb", borderRadius: 12, backgroundColor: "#f9fafb", padding: 6, gap: 4 },
  moveOption: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 6, paddingHorizontal: 8 },
  smallBadge: { width: 24, height: 24, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  moveOptionText: { fontSize: 13, fontWeight: "500", color: "#1f2937" },
  divider: { height: 1, backgroundColor: "#e5e7eb", marginVertical: 16 },
  polaroidCard: { alignSelf: "center", width: 215, backgroundColor: "#ffffff", padding: 12, paddingBottom: 14, borderRadius: 4, transform: [{ rotate: "-1.5deg" }], elevation: 5, borderWidth: 1, borderColor: "#f3f4f6" },
  polaroidImageBox: { width: "100%", aspectRatio: 1, backgroundColor: "#e5e7eb", alignItems: "center", justifyContent: "center", overflow: "hidden" },
  polaroidImage: { width: "100%", height: "100%" },
  polaroidDate: { marginTop: 10, textAlign: "center", fontSize: 12, color: "#4b5563", fontWeight: "500" },
  savedDescription: { marginTop: 18, fontSize: 13.5, lineHeight: 20, color: "#374151" },
  centerBackdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.35)", justifyContent: "center", padding: 20 },
  newListCard: { backgroundColor: "#ffffff", borderRadius: 20, padding: 20 },
  newListTitle: { fontSize: 18, fontWeight: "700", color: "#111827", marginBottom: 12 },
  colorRow: { flexDirection: "row", gap: 12, marginTop: 14 },
  colorDot: { width: 28, height: 28, borderRadius: 14 },
  colorDotSelected: { borderWidth: 3, borderColor: "#111827" },
  modalBackdrop: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0, 0, 0, 0.08)" },
  topDismissArea: { flex: 1 },
  sheet: { backgroundColor: "#ffffff", borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: "78%", paddingTop: 10, elevation: 16 },
  handle: { width: 36, height: 4, borderRadius: 2, backgroundColor: "#d1d5db", alignSelf: "center", marginBottom: 12 },
  formBody: { paddingHorizontal: 20, paddingBottom: 24 },
  sheetTitle: { fontSize: 22, fontWeight: "600", color: "#1f2937" },
  sheetSubtitle: { fontSize: 13, color: "#6b7280", marginTop: 2, marginBottom: 6 },
  label: { fontSize: 12, fontWeight: "600", color: "#4b5563", marginTop: 12, marginBottom: 6 },
  labelFocused: { color: "#1a73e8" },
  input: { borderWidth: 1, borderColor: "#d1d5db", borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, color: "#111827", backgroundColor: "#ffffff" },
  inputFocused: { borderWidth: 1.5, borderColor: "#1a73e8" },
  textArea: { minHeight: 76, textAlignVertical: "top" },
  selectBox: { borderWidth: 1, borderColor: "#d1d5db", borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: "#ffffff" },
  selectLeft: { flexDirection: "row", alignItems: "center", gap: 12 },
  listBadge: { width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center" },
  selectText: { fontSize: 15, color: "#1f2937", fontWeight: "500" },
  dropdownMenu: { marginTop: 6, borderWidth: 1, borderColor: "#e5e7eb", borderRadius: 12, backgroundColor: "#ffffff", overflow: "hidden" },
  dropdownItem: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 12, paddingVertical: 10 },
  dropdownItemActive: { backgroundColor: "#f3f4f6" },
  photoRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  photoPreviewBox: { width: 78, height: 78, borderRadius: 12, backgroundColor: "#e5e7eb", alignItems: "center", justifyContent: "center", overflow: "hidden" },
  photoSquare: { width: "100%", height: "100%" },
  addPhotoBox: { width: 78, height: 78, borderRadius: 12, borderWidth: 1, borderStyle: "dashed", borderColor: "#93c5fd", alignItems: "center", justifyContent: "center", backgroundColor: "#ffffff" },
  addPhotoText: { fontSize: 12, fontWeight: "600", color: "#1a73e8", marginTop: 2 },
  photoHelperText: { flex: 1, fontSize: 12, lineHeight: 17, color: "#4b5563" },
  actions: { flexDirection: "row", justifyContent: "flex-end", alignItems: "center", gap: 12, marginTop: 22 },
  cancelBtn: { paddingHorizontal: 16, paddingVertical: 11 },
  cancelText: { fontSize: 14, fontWeight: "600", color: "#1a73e8" },
  saveBtn: { backgroundColor: "#1a73e8", paddingHorizontal: 26, paddingVertical: 12, borderRadius: 999 },
  saveText: { fontSize: 14, fontWeight: "600", color: "#ffffff" },
});