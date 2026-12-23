import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { FormField } from '@/components/ui/FormField'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { Select } from '@/components/ui/Select'
import { CopyField } from '@/features/access-links/components/CopyField'
import { PasswordInput } from '@/features/auth/components/PasswordInput'
import { PhoneField } from '@/features/auth/components/PhoneField'
import { DEFAULT_COUNTRY } from '@/features/auth/constants/countries'
import { addMemberSchema, type AddMemberForm } from '@/features/auth/schemas'
import { applyServerErrors, errorMessage } from '@/features/auth/utils/serverErrors'
import { ApiError } from '@/lib/api/client'
import { useCreateMember, useTeams } from '../api/membersApi'
import { suggestPassword } from '../utils/suggestPassword'

/** "Add member": the admin makes the account and passes the phone number and password on themselves. */
export function AddMemberModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useTranslation(['members', 'auth'])
  const teams = useTeams(open)
  const create = useCreateMember()
  const [added, setAdded] = useState<{ name: string; phone: string; password: string } | null>(null)
  const {
    register,
    handleSubmit,
    setError,
    setValue,
    reset,
    formState: { errors },
  } = useForm<AddMemberForm>({
    resolver: zodResolver(addMemberSchema),
    defaultValues: { name: '', country_code: DEFAULT_COUNTRY, phone: '', password: '', password_confirmation: '', role: 'student', team_id: '' },
  })

  const again = () => {
    reset()
    create.reset()
    setAdded(null)
  }
  const close = () => {
    again()
    onClose()
  }
  const suggest = () => {
    const password = suggestPassword()
    setValue('password', password, { shouldValidate: true })
    setValue('password_confirmation', password, { shouldValidate: true })
  }
  const submit = handleSubmit(({ password_confirmation: _confirmation, ...values }) =>
    create.mutate(
      { ...values, team_id: values.team_id || null },
      {
        onSuccess: ({ data }) => setAdded({ name: data.user.name, phone: data.user.phone, password: values.password }),
        onError: (error) => applyServerErrors(error, setError, ['name', 'phone', 'password', 'role', 'team_id']),
      },
    ),
  )
  const message = (text: string | undefined) => text && t(`auth:${text}`, { defaultValue: text })
  const failed = create.error && !(create.error instanceof ApiError && create.error.code === 'validation_error')

  if (added) {
    return (
      <Modal
        open={open}
        onClose={close}
        title={t('addModal.doneTitle', { name: added.name })}
        description={t('addModal.doneBody')}
        footer={
          <>
            <Button variant="outline" onClick={again}>
              {t('addModal.another')}
            </Button>
            <Button onClick={close}>{t('addModal.done')}</Button>
          </>
        }
      >
        {(['phone', 'password'] as const).map((key) => (
          <div key={key} className="space-y-1.5">
            <p className="text-sm font-medium">{t(`addModal.${key}`)}</p>
            <CopyField value={added[key]} label={t(`addModal.${key}`)} />
          </div>
        ))}
        <p className="text-xs text-slate-500">{t('addModal.passwordHint')}</p>
      </Modal>
    )
  }

  return (
    <Modal
      open={open}
      onClose={close}
      title={t('addModal.title')}
      description={t('addModal.description')}
      footer={
        <>
          <Button variant="outline" onClick={close}>
            {t('confirm.cancel')}
          </Button>
          <Button type="submit" form="add-member" loading={create.isPending}>
            {t('addModal.submit')}
          </Button>
        </>
      }
    >
      <form id="add-member" noValidate autoComplete="off" onSubmit={submit} className="space-y-4">
        <FormField id="add-name" label={t('addModal.name')} error={message(errors.name?.message)}>
          <Input id="add-name" autoComplete="off" invalid={!!errors.name} {...register('name')} />
        </FormField>
        <PhoneField id="add-phone" country={register('country_code')} phone={register('phone')} error={message(errors.phone?.message)} />
        <FormField id="add-password" label={t('addModal.password')} error={message(errors.password?.message)}>
          <div className="flex gap-2">
            <div className="flex-1">
              <PasswordInput id="add-password" autoComplete="new-password" placeholder={t('auth:placeholders.newPassword')} invalid={!!errors.password} {...register('password')} />
            </div>
            <Button type="button" variant="outline" onClick={suggest}>
              {t('addModal.suggest')}
            </Button>
          </div>
          <p className="text-xs text-slate-500">{t('addModal.passwordHint')}</p>
        </FormField>
        <FormField id="add-password-confirmation" label={t('addModal.confirmPassword')} error={message(errors.password_confirmation?.message)}>
          <PasswordInput id="add-password-confirmation" autoComplete="new-password" invalid={!!errors.password_confirmation} {...register('password_confirmation')} />
        </FormField>
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField id="add-role" label={t('columns.role')} error={message(errors.role?.message)}>
            <Select id="add-role" {...register('role')} options={(['student', 'mentor'] as const).map((value) => ({ value, label: t(`roles.${value}`) }))} />
          </FormField>
          <FormField id="add-team" label={t('columns.team')} error={message(errors.team_id?.message)}>
            <Select id="add-team" {...register('team_id')} placeholder={t('noTeam')} options={(teams.data ?? []).map((team) => ({ value: team.id, label: team.name }))} />
          </FormField>
        </div>
        {failed && <Alert>{errorMessage(create.error, t('auth:errors.generic'))}</Alert>}
      </form>
    </Modal>
  )
}
