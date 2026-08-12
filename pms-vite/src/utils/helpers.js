export const STATUS_MAP = {
  Planning:   { label: 'Planning', color: 'default' },
  InProgress: { label: 'In Progress', color: 'primary' },
  OnHold:     { label: 'On Hold', color: 'warning' },
  Completed:  { label: 'Completed', color: 'success' },
  Cancelled:  { label: 'Cancelled', color: 'error' },
}

export const PRIORITY_MAP = {
  Low:      { label: 'Low', color: '#80868B' },
  Medium:   { label: 'Medium', color: '#F9AB00' },
  High:     { label: 'High', color: '#EA4335' },
  Critical: { label: 'Critical', color: '#9334E6' },
}

export const SUB_STATUS_MAP = {
  Todo:       { label: 'To Do', color: '#5F6368', bg: '#F1F3F4' },
  InProgress: { label: 'In Progress', color: '#1A73E8', bg: '#E8F0FE' },
  Review:     { label: 'In Review', color: '#E37400', bg: '#FEF7E0' },
  Done:       { label: 'Done', color: '#1E8E3E', bg: '#E6F4EA' },
}

export const ROLE_MAP = {
  Admin:   { label: 'Admin', color: 'error' },
  Manager: { label: 'Manager', color: 'warning' },
  Member:  { label: 'Member', color: 'primary' },
}

export const KANBAN_COLUMNS = [
  { id: 'Todo', title: 'To Do', color: '#5F6368' },
  { id: 'InProgress', title: 'In Progress', color: '#1A73E8' },
  { id: 'Review', title: 'In Review', color: '#E37400' },
  { id: 'Done', title: 'Done', color: '#1E8E3E' },
]

export const formatDate = (dateStr) => {
  if (!dateStr) return '—'
  return new Date(dateStr).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: '2-digit' })
}

export const formatDateTime = (dateStr) => {
  if (!dateStr) return '—'
  return new Date(dateStr).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })
}

export const isOverdue = (dueDateStr) => {
  if (!dueDateStr) return false
  return new Date(dueDateStr) < new Date()
}

export const getInitials = (name = '') =>
  name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2) || '?'

export const avatarColor = (name = '') => {
  const colors = ['#1A73E8','#9334E6','#1E8E3E','#E37400','#EA4335','#00ACC1']
  let hash = 0
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash)
  return colors[Math.abs(hash) % colors.length]
}
