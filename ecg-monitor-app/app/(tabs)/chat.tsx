import React, { useRef, useEffect } from 'react';
import {
  View,
  StyleSheet,
  Text,
  Platform,
  FlatList,
  KeyboardAvoidingView,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import ChatInput from '@/components/ChatInput';
import MessageBubble from '@/components/MessageBubble';
import { useChat } from '@/hooks/useChat';

export default function Index() {
  const { messages, sendMessage, isLoading, renderKey } = useChat();
  const flatListRef = useRef<FlatList>(null);

  useEffect(() => {
    if (messages.length > 0) {
      flatListRef.current?.scrollToOffset({ offset: 0, animated: true });
    }
  }, [messages.length, isLoading]);

  const displayMessages = isLoading
    ? [{ id: 'loading', role: 'assistant' as const, text: '' }, ...messages]
    : messages;

  return (
    <LinearGradient
      colors={['#E2F4FC', '#F2FAFD', '#FAFAFA', '#F7F7F7']}
      locations={[0, 0.149, 0.2885, 0.5844]}
      start={{ x: 0.5, y: 0 }}
      end={{ x: 0.5, y: 1 }}
      style={styles.container}
    >
      <SafeAreaView edges={['top', 'left', 'right']} style={styles.container}>
        <View style={styles.nav}>
          <View>
            <Text style={styles.font18}>Any Questions</Text>
            <Text style={styles.font14}>
              You can chat with your <Text style={{ color: '#333' }}>AI</Text>
            </Text>
          </View>
        </View>

        <KeyboardAvoidingView
          style={styles.keyboardView}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          keyboardVerticalOffset={Platform.OS === 'ios' ? 10 : 0}
        >
          <FlatList
            ref={flatListRef}
            data={displayMessages}
            keyExtractor={(msg) => msg.id}
            renderItem={({ item }) => (
              <MessageBubble message={item} isLoading={item.id === 'loading'} />
            )}
            style={styles.scrollView}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps='handled'
            showsVerticalScrollIndicator={false}
            inverted
            extraData={renderKey}
          />

          <ChatInput onSend={sendMessage} loading={isLoading} />
        </KeyboardAvoidingView>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    position: 'relative',
    paddingHorizontal: Platform.OS === 'ios' ? 16 : 10,
    paddingTop: Platform.OS === 'ios' ? 10 : 0,
  },
  keyboardView: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    // paddingHorizontal: 12,
    paddingBottom: 8,
    paddingTop: 8,
  },
  nav: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 24,
  },
  font18: {
    fontSize: 18,
    fontWeight: '600',
    lineHeight: 22,
    color: '#030303',
    letterSpacing: -0.2,
  },
  font14: {
    fontSize: 14,
    color: '#A3ADA4',
    letterSpacing: -0.2,
    lineHeight: 22,
    fontWeight: '500',
  },
});
