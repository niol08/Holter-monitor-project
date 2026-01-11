import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import TypingIndicator from './TypingIndicator';

export default function MessageBubble({
  message,
  isLoading,
}: {
  message: { id: string; role: 'user' | 'assistant'; text: string };
  isLoading?: boolean;
}) {
  const isUser = message.role === 'user';

  return (
    <View style={[styles.row, isUser ? styles.userRow : styles.assistantRow]}>
      <View
        style={[
          styles.bubble,
          isUser ? styles.userBubble : styles.assistantBubble,
        ]}
      >
        {isLoading ? (
          <TypingIndicator />
        ) : (
          <Text
            style={[
              styles.text,
              isUser ? styles.userText : styles.assistantText,
            ]}
          >
            {message.text}
          </Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { marginVertical: 6 },
  userRow: { alignItems: 'flex-end' },
  assistantRow: { alignItems: 'flex-start' },
  bubble: { maxWidth: '85%', padding: 10, borderRadius: 16 },
  userBubble: { backgroundColor: '#CCFAD4' },
  assistantBubble: {
    backgroundColor: '#DCEBFF',
  },
  text: { fontSize: 16, lineHeight: 20 },
  userText: { color: '#333333' },
  assistantText: { color: '#333333' },
});
