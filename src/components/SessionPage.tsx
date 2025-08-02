import React, { useState, useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Users, BookOpen, Tag as TagIcon, Clock, User, Play, FileText } from 'lucide-react'
import { supabase } from '../lib/supabase'

interface Question {
  id: string
  title: string
  content: string
  image_url: string | null
  order_index: number
}

interface SessionData {
  id: string
  name: string
  description: string | null
  created_at: string
  expires_at: string | null
  teacher_email: string
  class_name: string
  course_name: string | null
  tags: Array<{
    id: string
    name: string
    color: string
  }>
  participants: Array<{
    user_email: string
    joined_at: string
  }>
  questions: Question[]
}

interface SessionPageProps {
  user: any
}

export default function SessionPage({ user }: SessionPageProps) {
  const navigate = useNavigate()
  const { sessionId } = useParams<{ sessionId: string }>()
  const [session, setSession] = useState<SessionData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (sessionId) {
      fetchSession()
    }
  }, [sessionId])

  const fetchSession = async () => {
    if (!sessionId) return

    try {
      // Fetch session data
      const { data: sessionData, error: sessionError } = await supabase
        .from('sessions')
        .select(`
          id,
          name,
          description,
          created_at,
          expires_at,
          teachers!inner(email),
          classes!inner(name),
          courses(name)
        `)
        .eq('id', sessionId)
        .single()

      if (sessionError) {
        console.error('Error fetching session:', sessionError)
        setError('Session not found or access denied')
        return
      }

      // Fetch session tags
      const { data: sessionTags } = await supabase
        .from('session_tags')
        .select(`
          tags (
            id,
            name,
            color
          )
        `)
        .eq('session_id', sessionId)

      const tags = sessionTags?.map(st => st.tags).filter(Boolean) || []

      // Fetch participants
      const { data: participants } = await supabase
        .from('session_participants')
        .select('user_email, joined_at')
        .eq('session_id', sessionId)
        .order('joined_at', { ascending: true })

      // Fetch session questions
      const { data: sessionQuestions } = await supabase
        .from('session_questions')
        .select(`
          order_index,
          questions (
            id,
            title,
            content,
            image_url
          )
        `)
        .eq('session_id', sessionId)
        .order('order_index', { ascending: true })

      const questions = sessionQuestions?.map(sq => ({
        ...sq.questions,
        order_index: sq.order_index
      })) || []

      setSession({
        id: sessionData.id,
        name: sessionData.name,
        description: sessionData.description,
        created_at: sessionData.created_at,
        expires_at: sessionData.expires_at,
        teacher_email: sessionData.teachers.email,
        class_name: sessionData.classes.name,
        course_name: sessionData.courses?.name || null,
        tags,
        participants: participants || [],
        questions
      })
    } catch (error) {
      console.error('Error fetching session:', error)
      setError('Failed to load session')
    } finally {
      setLoading(false)
    }
  }

  const isExpired = (expiresAt: string | null) => {
    if (!expiresAt) return false
    return new Date(expiresAt) < new Date()
  }

  const getTimeRemaining = (expiresAt: string | null) => {
    if (!expiresAt) return null
    
    const now = new Date()
    const expires = new Date(expiresAt)
    const diff = expires.getTime() - now.getTime()
    
    if (diff <= 0) return 'Expired'
    
    const hours = Math.floor(diff / (1000 * 60 * 60))
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60))
    
    if (hours > 0) {
      return `${hours}h ${minutes}m remaining`
    } else {
      return `${minutes}m remaining`
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-indigo-50 to-purple-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-600">Loading session...</p>
        </div>
      </div>
    )
  }

  if (error || !session) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-indigo-50 to-purple-50 flex items-center justify-center">
        <div className="text-center">
          <p className="text-red-600 mb-4">{error || 'Session not found'}</p>
          <button
            onClick={() => navigate('/')}
            className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700"
          >
            Back to Dashboard
          </button>
        </div>
      </div>
    )
  }

  const expired = isExpired(session.expires_at)
  const timeRemaining = getTimeRemaining(session.expires_at)

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-50 to-purple-50">
      <div className="max-w-4xl mx-auto px-4 py-8">
        {/* Header */}
        <div className="bg-white rounded-2xl shadow-xl p-8 border border-gray-100 mb-8">
          <div className="flex items-center gap-4 mb-6">
            <button
              onClick={() => navigate('/')}
              className="p-2 hover:bg-gray-100 rounded-lg transition-colors duration-200"
            >
              <ArrowLeft className="w-5 h-5 text-gray-600" />
            </button>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-gradient-to-br from-purple-500 to-pink-600 rounded-full flex items-center justify-center">
                <Play className="w-5 h-5 text-white" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-gray-900">{session.name}</h1>
                <p className="text-gray-600">Learning Session</p>
              </div>
            </div>
          </div>

          {/* Session Status */}
          <div className="flex items-center gap-4 mb-4">
            {expired ? (
              <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-red-100 text-red-800">
                Session Expired
              </span>
            ) : (
              <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-green-100 text-green-800">
                Active Session
              </span>
            )}
            {timeRemaining && (
              <div className="flex items-center gap-1 text-sm text-gray-600">
                <Clock className="w-4 h-4" />
                <span className={expired ? 'text-red-500' : 'text-orange-500'}>
                  {timeRemaining}
                </span>
              </div>
            )}
          </div>

          {/* Session Description */}
          {session.description && (
            <p className="text-gray-700 mb-4">{session.description}</p>
          )}

          {/* Session Details */}
          <div className="grid md:grid-cols-2 gap-6">
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-gray-600">
                <Users className="w-4 h-4" />
                <span><strong>Class:</strong> {session.class_name}</span>
              </div>
              <div className="flex items-center gap-2 text-gray-600">
                <User className="w-4 h-4" />
                <span><strong>Teacher:</strong> {session.teacher_email}</span>
              </div>
              {session.course_name && (
                <div className="flex items-center gap-2 text-gray-600">
                  <BookOpen className="w-4 h-4" />
                  <span><strong>Course:</strong> {session.course_name}</span>
                </div>
              )}
            </div>
            <div className="space-y-3">
              <div className="text-gray-600">
                <strong>Created:</strong> {new Date(session.created_at).toLocaleString()}
              </div>
              {session.expires_at && (
                <div className="text-gray-600">
                  <strong>Expires:</strong> {new Date(session.expires_at).toLocaleString()}
                </div>
              )}
              <div className="text-gray-600">
                <strong>Participants:</strong> {session.participants.length}
              </div>
            </div>
          </div>

          {/* Tags */}
          {session.tags.length > 0 && (
            <div className="mt-6">
              <h3 className="text-sm font-medium text-gray-700 mb-2">Session Topics:</h3>
              <div className="flex flex-wrap gap-2">
                {session.tags.map((tag) => (
                  <span
                    key={tag.id}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-sm font-medium text-white"
                    style={{ backgroundColor: tag.color }}
                  >
                    <TagIcon className="w-3 h-3" />
                    {tag.name}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Session Content */}
        <div className="bg-white rounded-2xl shadow-xl border border-gray-100 mb-8">
          <div className="p-6 border-b border-gray-100">
            <h2 className="text-xl font-bold text-gray-900">Session Activity</h2>
            <p className="text-gray-600">
              {session.questions.length > 0 
                ? `${session.questions.length} question${session.questions.length !== 1 ? 's' : ''} in this session`
                : 'Interactive learning content will appear here'
              }
            </p>
          </div>
          
          <div className="p-6">
            {expired ? (
              <div className="text-center py-12">
                <Clock className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-gray-900 mb-2">Session Expired</h3>
                <p className="text-gray-600">This session is no longer active</p>
              </div>
            ) : session.questions.length > 0 ? (
              <div className="space-y-4">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">Session Questions</h3>
                {session.questions.map((question, index) => (
                  <div
                    key={question.id}
                    className="border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow duration-200"
                  >
                    <div className="flex items-start gap-4">
                      <div className="flex-shrink-0">
                        <div className="w-8 h-8 bg-indigo-100 text-indigo-600 rounded-full flex items-center justify-center font-semibold text-sm">
                          {index + 1}
                        </div>
                      </div>
                      {question.image_url && (
                        <div className="flex-shrink-0">
                          <img
                            src={question.image_url}
                            alt="Question image"
                            className="w-16 h-16 object-cover rounded-lg border border-gray-200"
                          />
                        </div>
                      )}
                      <div className="flex-1 min-w-0">
                        <h4 className="font-semibold text-gray-900 mb-2">{question.title}</h4>
                        <p className="text-gray-600 text-sm">{question.content}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-12">
                <Play className="w-12 h-12 text-indigo-400 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-gray-900 mb-2">Session Active</h3>
                <p className="text-gray-600">
                  You're now part of this learning session. Interactive content and activities will be displayed here.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Participants */}
        <div className="bg-white rounded-2xl shadow-xl border border-gray-100">
          <div className="p-6 border-b border-gray-100">
            <h2 className="text-xl font-bold text-gray-900">Participants</h2>
            <p className="text-gray-600">{session.participants.length} student{session.participants.length !== 1 ? 's' : ''} joined</p>
          </div>
          
          <div className="p-6">
            {session.participants.length === 0 ? (
              <div className="text-center py-8">
                <Users className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-gray-900 mb-2">No participants yet</h3>
                <p className="text-gray-600">Be the first to join this session!</p>
              </div>
            ) : (
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
                {session.participants.map((participant, index) => (
                  <div
                    key={index}
                    className="flex items-center gap-3 p-3 border border-gray-200 rounded-lg"
                  >
                    <div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-full flex items-center justify-center">
                      <User className="w-4 h-4 text-white" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-gray-900 truncate">{participant.user_email}</p>
                      <p className="text-xs text-gray-500">
                        Joined {new Date(participant.joined_at).toLocaleString()}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}