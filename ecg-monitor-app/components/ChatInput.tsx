import React, { useState } from 'react';
import {
  View,
  TextInput,
  TouchableOpacity,
  Image,
  Text,
  StyleSheet,
  Platform,
} from 'react-native';

export default function ChatInput({
  onSend,
  loading = false,
}: {
  onSend: (text: string) => Promise<void> | void;
  loading?: boolean;
}) {
  const [text, setText] = useState('');

  const handleSend = async () => {
    if (!text.trim() || loading) return;
    const t = text.trim();
    setText('');
    await onSend(t);
  };

  return (
    <View style={styles.container}>
      <TextInput
        value={text}
        onChangeText={setText}
        placeholder='Type Something'
        style={styles.input}
        multiline
        maxLength={500}
        textAlignVertical='center'
      />
      <TouchableOpacity
        onPress={handleSend}
        style={styles.sendBtn}
        activeOpacity={0.7}
        disabled={loading}
      >
        <Image
          source={require('@/assets/images/send.png')}
          height={16}
          width={16}
        />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    backgroundColor: 'transparent',
  },
  input: {
    flex: 1,
    minHeight: 48,
    maxHeight: 120,
    backgroundColor: '#fff',
    borderRadius: 32,
    paddingHorizontal: 12,
    paddingVertical: Platform.OS === 'ios' ? 14 : 10,
    borderWidth: 1,
    borderColor: '#EEE',
    fontSize: 15,
    position: 'relative',
    paddingRight: 56,
    paddingLeft: 16,
    paddingTop: Platform.OS === 'ios' ? 14 : 10,
  },
  sendBtn: {
    backgroundColor: '#202020',
    height: 40,
    width: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'absolute',
    right: 8,
  },
  sendText: { color: '#fff', fontWeight: '600', fontSize: 14 },
});
