import { z } from 'zod';

export const emailSchema = z
  .string()
  .trim()
  .email('Informe um e-mail válido.')
  .max(254, 'O e-mail é muito longo.');

const passwordSchema = z
  .string()
  .min(8, 'A senha deve ter pelo menos 8 caracteres.')
  .max(72, 'A senha deve ter no máximo 72 caracteres.');

export const signInSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Informe sua senha.').max(72),
});

export const signUpSchema = z
  .object({
    email: emailSchema,
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((value) => value.password === value.confirmPassword, {
    path: ['confirmPassword'],
    message: 'As senhas não coincidem.',
  });

export const passwordResetRequestSchema = z.object({
  email: emailSchema,
});

export const newPasswordSchema = z
  .object({
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((value) => value.password === value.confirmPassword, {
    path: ['confirmPassword'],
    message: 'As senhas não coincidem.',
  });

const optionalProfileText = (maximum: number) =>
  z.preprocess(
    (value) =>
      typeof value === 'string' && value.trim() === '' ? null : value,
    z.string().trim().max(maximum).nullable(),
  );

const semesterSchema = z.preprocess((value) => {
  if (value === '') return null;
  if (typeof value === 'string') return Number(value);
  return value;
}, z.number().int().min(1).max(20).nullable());

export const profileSchema = z.object({
  displayName: optionalProfileText(80),
  institution: optionalProfileText(160),
  semester: semesterSchema,
});
