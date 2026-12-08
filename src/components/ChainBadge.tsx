import { StyleSheet, Text, View } from 'react-native';
import { colors, fonts } from './theme';

// Recognisable colours for Austrian supermarket chains (used only as a visual hint).
const CHAIN_COLORS: Record<string, { bg: string; fg: string }> = {
  billa: { bg: '#FFE500', fg: '#E3000F' },
  spar: { bg: '#00843D', fg: '#FFFFFF' },
  hofer: { bg: '#1E3C7C', fg: '#FFFFFF' },
  lidl: { bg: '#0050AA', fg: '#FFF000' },
  penny: { bg: '#CD1414', fg: '#FFFFFF' },
  mpreis: { bg: '#E30613', fg: '#FFFFFF' },
  unimarkt: { bg: '#E2001A', fg: '#FFFFFF' },
  dm: { bg: '#002878', fg: '#FFFFFF' },
};

export function ChainBadge({ name, chain, size = 44 }: { name: string; chain?: string; size?: number }) {
  const c = (chain && CHAIN_COLORS[chain]) || { bg: colors.primarySoft, fg: colors.primary };
  const initials = name
    .replace(/[^\p{L}\s]/gu, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();
  return (
    <View style={[s.badge, { width: size, height: size, borderRadius: size / 3.2, backgroundColor: c.bg }]}>
      <Text style={[s.text, { color: c.fg, fontSize: size * 0.36 }]}>{initials || '🛒'}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  badge: { alignItems: 'center', justifyContent: 'center' },
  text: { fontFamily: fonts.displayHeavy },
});
