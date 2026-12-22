import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Alert } from '@/components/ui/Alert'
import { Icon } from '@/components/ui/Icon'
import { Switch } from '@/components/ui/Switch'
import { readDeviceChoice, saveDeviceChoice, type DeviceChoice } from '../guestDevices'
import type { GuestPermissions } from '../types'

type Device = keyof DeviceChoice

const stop = (stream: MediaStream) => stream.getTracks().forEach((track) => track.stop())

/** Asks the browser for a device; the reason when it can't be used. */
async function open(device: Device): Promise<MediaStream | 'permission' | 'device'> {
  try {
    return await navigator.mediaDevices.getUserMedia(device === 'camera' ? { video: true } : { audio: true })
  } catch (error) {
    const name = (error as { name?: string }).name
    return name === 'NotAllowedError' || name === 'SecurityError' ? 'permission' : 'device'
  }
}

/**
 * Before entering: see yourself and choose whether you go in with the microphone and camera on. Both
 * start off, and nothing is sent to anyone from here. What the link doesn't allow can't be turned on.
 */
export function DeviceSetup({ permissions }: { permissions: GuestPermissions }) {
  const { t } = useTranslation(['links', 'office'])
  const [choice, setChoice] = useState<DeviceChoice>(() => {
    const saved = readDeviceChoice()
    return { microphone: saved.microphone && permissions.microphone, camera: saved.camera && permissions.camera }
  })
  const [problem, setProblem] = useState<'permission' | 'device' | null>(null)
  const video = useRef<HTMLVideoElement>(null)

  useEffect(() => saveDeviceChoice(choice), [choice])

  // The camera preview runs while the camera is on, and is released when entering or leaving this page.
  useEffect(() => {
    if (!choice.camera) return
    let cancelled = false
    let stream: MediaStream | null = null
    void open('camera').then((result) => {
      if (typeof result === 'string') {
        if (cancelled) return
        setProblem(result)
        setChoice((current) => ({ ...current, camera: false }))
      } else if (cancelled) stop(result)
      else {
        stream = result
        if (video.current) video.current.srcObject = result
      }
    })

    return () => {
      cancelled = true
      if (stream) stop(stream)
    }
  }, [choice.camera])

  const toggle = (device: Device, on: boolean) => {
    setProblem(null)
    setChoice((current) => ({ ...current, [device]: on }))
    // Ask for the microphone now, so a blocked one shows here and not in the middle of a conversation.
    if (device === 'microphone' && on) {
      void open('microphone').then((result) => {
        if (typeof result !== 'string') return stop(result)
        setProblem(result)
        setChoice((current) => ({ ...current, microphone: false }))
      })
    }
  }

  return (
    <section className="space-y-3" aria-label={t('guestEntry.devices.title')}>
      <div className="fixed-colors relative aspect-video overflow-hidden rounded-xl bg-night-950 text-white">
        {choice.camera ? (
          <video ref={video} autoPlay muted playsInline className="size-full -scale-x-100 object-cover" aria-label={t('guestEntry.devices.preview')} />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-sm text-white/70">
            <Icon name="video-off" className="size-7" />
            {t('guestEntry.devices.cameraOff')}
          </div>
        )}
      </div>
      <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white px-3">
        {(['microphone', 'camera'] as const).map((device) => (
          <Switch
            key={device}
            label={t(`permissions.${device}`)}
            description={permissions[device] ? undefined : t('guestEntry.devices.notAllowed')}
            checked={choice[device]}
            disabled={!permissions[device]}
            onChange={(on) => toggle(device, on)}
          />
        ))}
      </div>
      {problem && <Alert>{t(`office:media.problem.${problem}`)}</Alert>}
      <p className="text-xs text-slate-500">{t(permissions.screen_share ? 'guestEntry.devices.hintScreen' : 'guestEntry.devices.hint')}</p>
    </section>
  )
}
