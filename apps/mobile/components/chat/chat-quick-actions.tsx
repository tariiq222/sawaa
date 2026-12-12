import { Pressable, StyleSheet, ScrollView } from 'react-native';

import { ThemedText } from '@/theme/components/ThemedText';
import { getSawaaRoles, sawaaRadius, sawaaSpacing, withAlpha } from '@/theme/sawaa/tokens';
import { useTheme } from '@/theme/useTheme';
import type { QuickReply } from '@/types/chat';

interface ChatQuickActionsProps {
  quickReplies: QuickReply[];
  onPress: (action: string, label: string) => void;
}

export function ChatQuickActions({ quickReplies, onPress }: ChatQuickActionsProps) {
  const { isRTL, scheme } = useTheme();
  const selection = getSawaaRoles(scheme).selection;

  if (quickReplies.length === 0) return null;

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={[
        styles.container,
        { flexDirection: isRTL ? 'row-reverse' : 'row' },
      ]}
    >
      {quickReplies.map((reply) => {
        const label = isRTL ? reply.label_ar : reply.label_en;
        return (
          <Pressable
            key={reply.action}
            onPress={() => onPress(reply.action, label)}
            style={[
              styles.chip,
              { borderColor: withAlpha(selection.fill, 0.25), backgroundColor: withAlpha(selection.fill, 0.08) },
            ]}
          >
            <ThemedText variant="caption" color={selection.fill}>
              {label}
            </ThemedText>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { gap: sawaaSpacing.sm, paddingHorizontal: sawaaSpacing.md, paddingVertical: sawaaSpacing.sm },
  chip: {
    paddingHorizontal: sawaaSpacing.lg,
    paddingVertical: sawaaSpacing.sm,
    borderRadius: sawaaRadius.chip,
    borderWidth: 1,
  },
});
