import { useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import { router, useLocalSearchParams } from 'expo-router';
import { getProductByBarcode } from '@/lib/api/openFoodFacts';
import { putFood } from '@/lib/foodCache';
import { Button, Field, Loading, Muted, Screen } from '@/components/ui';
import { colors } from '@/components/theme';

export default function Scan() {
  const params = useLocalSearchParams<{ meal?: string; date?: string }>();
  const [permission, requestPermission] = useCameraPermissions();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [manual, setManual] = useState('');
  const lastCode = useRef<string | null>(null);

  const lookup = async (code: string) => {
    if (busy || code === lastCode.current) return;
    lastCode.current = code;
    setBusy(true);
    setMessage(null);
    try {
      const food = await getProductByBarcode(code);
      if (!food) {
        setMessage(`No nutrition data found for barcode ${code}. Try searching by name instead.`);
        return;
      }
      putFood(food);
      router.replace({ pathname: '/food/[id]', params: { id: food.id, meal: params.meal, date: params.date } });
    } catch {
      setMessage('Could not look up this product right now. Check your connection and try again.');
      lastCode.current = null;
    } finally {
      setBusy(false);
    }
  };

  const onScanned = (r: BarcodeScanningResult) => lookup(r.data);

  return (
    <Screen scroll={false}>
      {!permission ? (
        <Loading />
      ) : !permission.granted ? (
        <View style={{ padding: 16 }}>
          <Muted style={{ marginBottom: 12 }}>Camera access is needed to scan barcodes on food packages.</Muted>
          <Button title="Allow camera" onPress={requestPermission} />
        </View>
      ) : (
        <View style={s.cameraBox}>
          <CameraView
            style={StyleSheet.absoluteFill}
            facing="back"
            barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e'] }}
            onBarcodeScanned={busy ? undefined : onScanned}
          />
          <View style={s.frame} pointerEvents="none" />
        </View>
      )}
      <View style={{ padding: 16 }}>
        {busy ? <Loading text="Looking up product…" /> : null}
        {message ? <Text style={{ color: colors.danger, marginBottom: 8 }}>{message}</Text> : null}
        <Field
          label="Or type the barcode number"
          value={manual}
          onChangeText={setManual}
          keyboardType="number-pad"
          placeholder="e.g. 9001414009208"
        />
        <Button
          title="Look up"
          variant="secondary"
          disabled={manual.trim().length < 8}
          onPress={() => {
            lastCode.current = null;
            lookup(manual.trim());
          }}
        />
      </View>
    </Screen>
  );
}

const s = StyleSheet.create({
  cameraBox: { height: 320, backgroundColor: '#000', alignItems: 'center', justifyContent: 'center' },
  frame: { width: 260, height: 140, borderWidth: 3, borderColor: '#fff', borderRadius: 12 },
});
