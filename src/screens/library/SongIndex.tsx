import { useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { sectionAt, type SongSection } from '../../domain/songIndex';
import { createStyles } from '../../theme/theme';

export function SongIndex({
  sections,
  jump,
}: {
  sections: SongSection[];
  jump: (index: number) => void;
}) {
  const styles = useStyles();
  const [height, setHeight] = useState(0);
  const [active, setActive] = useState<number | null>(null);
  const last = useRef(-1);
  const chosen = useRef(0);
  const stride = Math.max(
    1,
    Math.ceil((sections.length * 14) / Math.max(1, height)),
  );
  const select = (position: number) => {
    const section = sections[position];
    if (!section || position === last.current) return;
    last.current = chosen.current = position;
    setActive(position);
    jump(section.index);
  };
  const finish = () => {
    last.current = -1;
    setActive(null);
  };
  return (
    <View style={styles.side}>
      <View
        style={[styles.rail, { maxHeight: sections.length * 24 }]}
        accessible
        accessibilityLabel="Índice alfabético de canciones"
        accessibilityRole="adjustable"
        accessibilityActions={[
          { name: 'increment', label: 'Letra siguiente' },
          { name: 'decrement', label: 'Letra anterior' },
        ]}
        accessibilityValue={{
          text: sections[active ?? chosen.current]?.letter,
        }}
        onAccessibilityAction={e => {
          const step = e.nativeEvent.actionName === 'increment' ? 1 : -1;
          select(
            Math.max(0, Math.min(sections.length - 1, chosen.current + step)),
          );
          finish();
        }}
        onLayout={e => setHeight(e.nativeEvent.layout.height)}
        onStartShouldSetResponder={() => true}
        onResponderGrant={e =>
          select(sectionAt(e.nativeEvent.locationY, height, sections.length))
        }
        onResponderMove={e =>
          select(sectionAt(e.nativeEvent.locationY, height, sections.length))
        }
        onResponderRelease={finish}
        onResponderTerminate={finish}
      >
        {sections.map(({ letter }, i) => (
          <View pointerEvents="none" style={styles.slot} key={letter}>
            {i % stride === 0 && (
              <Text
                allowFontScaling={false}
                style={[styles.letter, i === active && styles.selected]}
              >
                {letter}
              </Text>
            )}
          </View>
        ))}
      </View>
      {active !== null && sections[active] && (
        <View pointerEvents="none" style={styles.preview}>
          <Text style={styles.large}>{sections[active].letter}</Text>
        </View>
      )}
    </View>
  );
}

const useStyles = createStyles(colors => ({
  side: { width: 32, justifyContent: 'center', alignItems: 'center' },
  rail: { flex: 1, width: 32, paddingHorizontal: 2 },
  slot: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  letter: {
    color: colors.textSecondary,
    fontWeight: '700',
    fontSize: 11,
    lineHeight: 14,
  },
  selected: { color: colors.accent },
  preview: {
    position: 'absolute',
    right: 40,
    width: 56,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accent,
    borderRadius: colors.design.radius.md,
  },
  large: { color: colors.onAccent, fontWeight: '700', fontSize: 26 },
}));
