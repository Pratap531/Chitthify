import nodemailer from "nodemailer";

const transporter = nodemailer.createTransport({
  host: process.env.ETHEREAL_HOST,
  port: Number(process.env.ETHEREAL_PORT),
  secure: process.env.ETHEREAL_SECURE === "true",
  auth: {
    user: process.env.ETHEREAL_USER,
    pass: process.env.ETHEREAL_PASS,
  },
});

export async function sendEmail(
  from: string,
  to: string,
  subject: string,
  text: string
) {
  const info = await transporter.sendMail({
    from,
    to,
    subject,
    text,
  });

  return {
    messageId: info.messageId,
    previewUrl: nodemailer.getTestMessageUrl(info),
  };
}