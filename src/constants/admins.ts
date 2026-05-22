export const ADMIN_EMAILS = [
  'nguyenvandung19112010@gmail.com'
];

export const isUserAdmin = (email: string | null | undefined) => {
  if (!email) return false;
  return ADMIN_EMAILS.includes(email);
};
