import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

async function main() {
  console.log('Seeding database...')

  // Delete existing data
  await prisma.matchResult.deleteMany()
  await prisma.subtitleSegment.deleteMany()
  await prisma.subtitle.deleteMany()
  await prisma.material.deleteMany()
  await prisma.task.deleteMany()
  await prisma.aiAuditLog.deleteMany()

  // Create materials
  await prisma.material.create({
    data: {
      name: "山峰风景",
      type: "IMAGE",
      fileUrl: "https://placehold.co/600x400?text=山峰风景",
      tags: JSON.stringify(["自然", "风景", "户外"]),
      keywords: JSON.stringify(["山", "登山", "户外", "自然", "风景"]),
    }
  })

  await prisma.material.create({
    data: {
      name: "海滩日落",
      type: "IMAGE",
      fileUrl: "https://placehold.co/600x400?text=海滩日落",
      tags: JSON.stringify(["自然", "风景"]),
      keywords: JSON.stringify(["海滩", "日落", "海洋", "度假", "放松"]),
    }
  })

  await prisma.material.create({
    data: {
      name: "森林小径",
      type: "IMAGE",
      fileUrl: "https://placehold.co/600x400?text=森林小径",
      tags: JSON.stringify(["自然", "风景", "户外"]),
      keywords: JSON.stringify(["森林", "树木", "徒步", "自然", "绿色"]),
    }
  })

  await prisma.material.create({
    data: {
      name: "现代办公室",
      type: "IMAGE",
      fileUrl: "https://placehold.co/600x400?text=现代办公室",
      tags: JSON.stringify(["商务", "城市"]),
      keywords: JSON.stringify(["办公室", "工作", "商务", "会议", "职业"]),
    }
  })

  await prisma.material.create({
    data: {
      name: "商务会议",
      type: "IMAGE",
      fileUrl: "https://placehold.co/600x400?text=商务会议",
      tags: JSON.stringify(["商务", "城市"]),
      keywords: JSON.stringify(["会议", "商务", "团队", "协作", "企业"]),
    }
  })

  await prisma.material.create({
    data: {
      name: "笔记本电脑",
      type: "IMAGE",
      fileUrl: "https://placehold.co/600x400?text=笔记本电脑",
      tags: JSON.stringify(["科技", "数码"]),
      keywords: JSON.stringify(["电脑", "科技", "编程", "数字", "工作"]),
    }
  })

  await prisma.material.create({
    data: {
      name: "智能手机",
      type: "IMAGE",
      fileUrl: "https://placehold.co/600x400?text=智能手机",
      tags: JSON.stringify(["科技", "数码"]),
      keywords: JSON.stringify(["手机", "科技", "通讯", "应用", "智能"]),
    }
  })

  await prisma.material.create({
    data: {
      name: "咖啡时光",
      type: "IMAGE",
      fileUrl: "https://placehold.co/600x400?text=咖啡时光",
      tags: JSON.stringify(["生活", "日常"]),
      keywords: JSON.stringify(["咖啡", "早晨", "生活", "休闲", "放松"]),
    }
  })

  await prisma.material.create({
    data: {
      name: "城市通勤",
      type: "IMAGE",
      fileUrl: "https://placehold.co/600x400?text=城市通勤",
      tags: JSON.stringify(["生活", "日常"]),
      keywords: JSON.stringify(["通勤", "城市", "交通", "上班", "日常"]),
    }
  })

  await prisma.material.create({
    data: {
      name: "成长之路",
      type: "IMAGE",
      fileUrl: "https://placehold.co/600x400?text=成长之路",
      tags: JSON.stringify(["抽象", "概念"]),
      keywords: JSON.stringify(["成长", "成功", "目标", "进步", "未来"]),
    }
  })

  console.log('Database seeded!')
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect())
