import { useState, useEffect, useRef } from 'react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { callAIAgent } from '@/utils/aiAgent'
import type { NormalizedAgentResponse } from '@/utils/aiAgent'
import {
  MessageCircle,
  X,
  Send,
  Minus,
  User,
  Bot,
  Copy,
  CheckCircle,
  AlertTriangle,
  Loader2
} from 'lucide-react'
import { cn } from '@/lib/utils'

// Agent Configuration
const AGENT_ID = '696113825e0239738a838e7a'
const AGENT_NAME = 'Support Assistant'

// TypeScript interfaces based on ACTUAL test response
interface AgentResult {
  answer: string
  sources: any[]
  confidence: number
  follow_up_suggestions: string[]
  needs_escalation: boolean
}

interface Message {
  id: string
  role: 'user' | 'agent'
  content: string
  timestamp: Date
  metadata?: {
    confidence?: number
    needs_escalation?: boolean
    follow_up_suggestions?: string[]
  }
}

// Generate unique IDs
function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
}

function generateUserId(): string {
  const stored = localStorage.getItem('support_user_id')
  if (stored) return stored
  const newId = `user-${generateId()}`
  localStorage.setItem('support_user_id', newId)
  return newId
}

function generateSessionId(): string {
  const stored = sessionStorage.getItem('support_session_id')
  if (stored) return stored
  const newId = `session-${generateId()}`
  sessionStorage.setItem('support_session_id', newId)
  return newId
}

// Format timestamp helper
function formatTime(date: Date): string {
  const now = new Date()
  const diff = now.getTime() - date.getTime()
  const minutes = Math.floor(diff / 60000)

  if (minutes < 1) return 'Just now'
  if (minutes < 60) return `${minutes}m ago`
  if (minutes < 1440) return `${Math.floor(minutes / 60)}h ago`
  return date.toLocaleDateString()
}

// Sample messages for initial visualization
const SAMPLE_MESSAGES: Message[] = [
  {
    id: '1',
    role: 'agent',
    content: 'Hello! How can I help you today?',
    timestamp: new Date(Date.now() - 5 * 60 * 1000),
    metadata: {
      confidence: 1.0,
      needs_escalation: false,
      follow_up_suggestions: [
        'Tell me about your pricing plans',
        'How do I get started?',
        'Do you offer technical support?'
      ]
    }
  }
]

export default function Home() {
  const [isExpanded, setIsExpanded] = useState(false)
  const [messages, setMessages] = useState<Message[]>(SAMPLE_MESSAGES)
  const [inputValue, setInputValue] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [userId] = useState(generateUserId())
  const [sessionId] = useState(generateSessionId())
  const scrollAreaRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    if (scrollAreaRef.current) {
      const scrollContainer = scrollAreaRef.current.querySelector('[data-radix-scroll-area-viewport]')
      if (scrollContainer) {
        scrollContainer.scrollTop = scrollContainer.scrollHeight
      }
    }
  }, [messages, isLoading])

  // Focus textarea when expanded
  useEffect(() => {
    if (isExpanded && textareaRef.current) {
      textareaRef.current.focus()
    }
  }, [isExpanded])

  const handleSendMessage = async () => {
    const trimmedInput = inputValue.trim()
    if (!trimmedInput || isLoading) return

    // Add user message
    const userMessage: Message = {
      id: generateId(),
      role: 'user',
      content: trimmedInput,
      timestamp: new Date()
    }
    setMessages(prev => [...prev, userMessage])
    setInputValue('')
    setIsLoading(true)

    try {
      // Call AI Agent
      const result = await callAIAgent(trimmedInput, AGENT_ID, {
        user_id: userId,
        session_id: sessionId
      })

      if (result.success && result.response.status === 'success') {
        const agentResult = result.response.result as AgentResult

        // Add agent response message
        const agentMessage: Message = {
          id: generateId(),
          role: 'agent',
          content: agentResult.answer || 'I apologize, but I could not generate a response.',
          timestamp: new Date(),
          metadata: {
            confidence: agentResult.confidence,
            needs_escalation: agentResult.needs_escalation,
            follow_up_suggestions: agentResult.follow_up_suggestions || []
          }
        }
        setMessages(prev => [...prev, agentMessage])
      } else {
        // Error response
        const errorMessage: Message = {
          id: generateId(),
          role: 'agent',
          content: result.response.message || 'Sorry, I encountered an error. Please try again.',
          timestamp: new Date(),
          metadata: {
            confidence: 0,
            needs_escalation: true
          }
        }
        setMessages(prev => [...prev, errorMessage])
      }
    } catch (error) {
      // Network error
      const errorMessage: Message = {
        id: generateId(),
        role: 'agent',
        content: 'Sorry, I am unable to connect right now. Please try again later.',
        timestamp: new Date(),
        metadata: {
          confidence: 0,
          needs_escalation: true
        }
      }
      setMessages(prev => [...prev, errorMessage])
    } finally {
      setIsLoading(false)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSendMessage()
    }
  }

  const handleQuickReply = (suggestion: string) => {
    setInputValue(suggestion)
    if (textareaRef.current) {
      textareaRef.current.focus()
    }
  }

  const copyMessage = (content: string) => {
    navigator.clipboard.writeText(content)
  }

  // Collapsed widget button
  if (!isExpanded) {
    return (
      <div className="fixed bottom-6 right-6 z-50">
        <Button
          size="lg"
          onClick={() => setIsExpanded(true)}
          className="h-14 w-14 rounded-full bg-gradient-to-r from-blue-600 to-purple-600 shadow-lg hover:shadow-xl transition-all duration-300 hover:scale-110"
        >
          <MessageCircle className="h-6 w-6 text-white animate-pulse" />
        </Button>
      </div>
    )
  }

  // Expanded chat interface
  return (
    <div className="fixed bottom-6 right-6 z-50 w-[400px] max-w-[calc(100vw-3rem)]">
      <Card className="flex flex-col h-[600px] max-h-[calc(100vh-6rem)] shadow-2xl border-2 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 bg-gradient-to-r from-blue-600 to-purple-600 text-white">
          <div className="flex items-center gap-3">
            <Avatar className="h-9 w-9 border-2 border-white">
              <AvatarFallback className="bg-white text-blue-600">
                <Bot className="h-5 w-5" />
              </AvatarFallback>
            </Avatar>
            <div>
              <div className="font-semibold text-sm">{AGENT_NAME}</div>
              <div className="flex items-center gap-1.5 text-xs">
                <div className="h-2 w-2 rounded-full bg-green-400 animate-pulse" />
                <span className="text-white/90">Online</span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setIsExpanded(false)}
              className="h-8 w-8 text-white hover:bg-white/20 rounded-full"
            >
              <Minus className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setIsExpanded(false)}
              className="h-8 w-8 text-white hover:bg-white/20 rounded-full"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Messages Area */}
        <ScrollArea ref={scrollAreaRef} className="flex-1 px-4 py-4 bg-gray-50">
          <div className="space-y-4">
            {messages.map((message) => (
              <div key={message.id}>
                <MessageBubble
                  message={message}
                  onCopy={copyMessage}
                  onQuickReply={handleQuickReply}
                />
              </div>
            ))}

            {/* Typing indicator */}
            {isLoading && (
              <div className="flex items-start gap-2">
                <Avatar className="h-8 w-8 mt-1">
                  <AvatarFallback className="bg-gradient-to-br from-blue-500 to-purple-500 text-white">
                    <Bot className="h-4 w-4" />
                  </AvatarFallback>
                </Avatar>
                <div className="bg-white rounded-2xl rounded-tl-sm px-4 py-3 shadow-sm">
                  <div className="flex gap-1">
                    <div className="h-2 w-2 rounded-full bg-gray-400 animate-bounce" style={{ animationDelay: '0ms' }} />
                    <div className="h-2 w-2 rounded-full bg-gray-400 animate-bounce" style={{ animationDelay: '150ms' }} />
                    <div className="h-2 w-2 rounded-full bg-gray-400 animate-bounce" style={{ animationDelay: '300ms' }} />
                  </div>
                </div>
              </div>
            )}
          </div>
        </ScrollArea>

        <Separator />

        {/* Input Footer */}
        <div className="p-4 bg-white">
          <div className="flex items-end gap-2">
            <Textarea
              ref={textareaRef}
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Type your message..."
              className="min-h-[44px] max-h-[120px] resize-none rounded-xl border-gray-300 focus:border-blue-500"
              disabled={isLoading}
            />
            <Button
              onClick={handleSendMessage}
              disabled={!inputValue.trim() || isLoading}
              size="icon"
              className="h-11 w-11 rounded-xl bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 flex-shrink-0"
            >
              {isLoading ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <Send className="h-5 w-5" />
              )}
            </Button>
          </div>
          <div className="mt-2 text-xs text-gray-500 text-center">
            Press Enter to send, Shift+Enter for new line
          </div>
        </div>
      </Card>
    </div>
  )
}

// Message Bubble Component
function MessageBubble({
  message,
  onCopy,
  onQuickReply
}: {
  message: Message
  onCopy: (content: string) => void
  onQuickReply: (suggestion: string) => void
}) {
  const [showCopied, setShowCopied] = useState(false)
  const [showTime, setShowTime] = useState(false)

  const handleCopy = () => {
    onCopy(message.content)
    setShowCopied(true)
    setTimeout(() => setShowCopied(false), 2000)
  }

  const isUser = message.role === 'user'

  return (
    <div className={cn('flex gap-2', isUser ? 'flex-row-reverse' : 'flex-row')}>
      {/* Avatar */}
      {!isUser && (
        <Avatar className="h-8 w-8 mt-1 flex-shrink-0">
          <AvatarFallback className="bg-gradient-to-br from-blue-500 to-purple-500 text-white">
            <Bot className="h-4 w-4" />
          </AvatarFallback>
        </Avatar>
      )}
      {isUser && (
        <Avatar className="h-8 w-8 mt-1 flex-shrink-0">
          <AvatarFallback className="bg-gray-600 text-white">
            <User className="h-4 w-4" />
          </AvatarFallback>
        </Avatar>
      )}

      {/* Message Content */}
      <div className={cn('flex flex-col max-w-[75%]', isUser ? 'items-end' : 'items-start')}>
        <div
          className={cn(
            'group relative rounded-2xl px-4 py-2.5 shadow-sm',
            isUser
              ? 'bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-tr-sm'
              : 'bg-white text-gray-800 rounded-tl-sm'
          )}
          onMouseEnter={() => setShowTime(true)}
          onMouseLeave={() => setShowTime(false)}
        >
          {/* Message Text */}
          <div className="text-sm leading-relaxed whitespace-pre-wrap break-words">
            {message.content}
          </div>

          {/* Confidence Badge (for low confidence) */}
          {!isUser && message.metadata?.confidence !== undefined && message.metadata.confidence < 0.7 && (
            <Badge variant="outline" className="mt-2 text-xs border-yellow-500 text-yellow-700">
              <AlertTriangle className="h-3 w-3 mr-1" />
              Low Confidence
            </Badge>
          )}

          {/* Escalation Flag */}
          {!isUser && message.metadata?.needs_escalation && (
            <Badge variant="outline" className="mt-2 text-xs border-red-500 text-red-700">
              <AlertTriangle className="h-3 w-3 mr-1" />
              May need human support
            </Badge>
          )}

          {/* Copy Button */}
          {!isUser && (
            <button
              onClick={handleCopy}
              className="absolute -right-2 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-opacity h-7 w-7 rounded-full bg-white shadow-md flex items-center justify-center hover:bg-gray-100"
              title="Copy message"
            >
              {showCopied ? (
                <CheckCircle className="h-3.5 w-3.5 text-green-600" />
              ) : (
                <Copy className="h-3.5 w-3.5 text-gray-600" />
              )}
            </button>
          )}
        </div>

        {/* Timestamp */}
        {showTime && (
          <div className="text-xs text-gray-500 mt-1 px-1">
            {formatTime(message.timestamp)}
          </div>
        )}

        {/* Quick Reply Suggestions */}
        {!isUser && message.metadata?.follow_up_suggestions && message.metadata.follow_up_suggestions.length > 0 && (
          <div className="flex flex-col gap-2 mt-3 w-full">
            {message.metadata.follow_up_suggestions.map((suggestion, idx) => (
              <button
                key={idx}
                onClick={() => onQuickReply(suggestion)}
                className="text-left text-sm px-3 py-2 rounded-lg border border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100 hover:border-blue-300 transition-colors"
              >
                {suggestion}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
