
import prisma from '../src/config/database.js'

const teams = [
  {
    name: 'Mumbai Tigers',
    shortName: 'MT',
    country: 'India',
    players: [
      { name: 'Arjun Sharma', role: 'BATSMAN', jerseyNumber: 18, nationality: 'India', battingStyle: 'Right Handed' },
      { name: 'Rohan Patel', role: 'BATSMAN', jerseyNumber: 45, nationality: 'India', battingStyle: 'Left Handed' },
      { name: 'Vikram Singh', role: 'ALL_ROUNDER', jerseyNumber: 7, nationality: 'India', battingStyle: 'Right Handed', bowlingStyle: 'Right Arm Medium' },
      { name: 'Karan Mehta', role: 'WICKET_KEEPER', jerseyNumber: 1, nationality: 'India', battingStyle: 'Right Handed' },
      { name: 'Rahul Verma', role: 'BOWLER', jerseyNumber: 11, nationality: 'India', bowlingStyle: 'Right Arm Fast' },
    ],
  },
  {
    name: 'Chennai Kings',
    shortName: 'CK',
    country: 'India',
    players: [
      { name: 'Aditya Rao', role: 'BATSMAN', jerseyNumber: 10, nationality: 'India', battingStyle: 'Right Handed' },
      { name: 'Dev Malhotra', role: 'ALL_ROUNDER', jerseyNumber: 8, nationality: 'India', battingStyle: 'Left Handed', bowlingStyle: 'Left Arm Spin' },
      { name: 'Siddharth Nair', role: 'WICKET_KEEPER', jerseyNumber: 21, nationality: 'India', battingStyle: 'Right Handed' },
      { name: 'Aman Khan', role: 'BOWLER', jerseyNumber: 4, nationality: 'India', bowlingStyle: 'Right Arm Fast' },
    ],
  },
  {
    name: 'Mumbai Strikers',
    shortName: 'MS',
    country: 'India',
    players: [
      { name: 'Ishaan Desai', role: 'BATSMAN', jerseyNumber: 17, nationality: 'India', battingStyle: 'Left Handed' },
      { name: 'Neil Joshi', role: 'BATSMAN', jerseyNumber: 23, nationality: 'India', battingStyle: 'Right Handed' },
      { name: 'Kabir Shah', role: 'ALL_ROUNDER', jerseyNumber: 6, nationality: 'India', battingStyle: 'Right Handed', bowlingStyle: 'Right Arm Off Break' },
      { name: 'Harsh Kulkarni', role: 'BOWLER', jerseyNumber: 99, nationality: 'India', bowlingStyle: 'Left Arm Fast' },
    ],
  },
  {
    name: 'Delhi Warriors',
    shortName: 'DW',
    country: 'India',
    players: [
      { name: 'Yash Kapoor', role: 'BATSMAN', jerseyNumber: 12, nationality: 'India', battingStyle: 'Right Handed' },
      { name: 'Manav Bhatia', role: 'WICKET_KEEPER', jerseyNumber: 5, nationality: 'India', battingStyle: 'Right Handed' },
      { name: 'Aarav Mishra', role: 'ALL_ROUNDER', jerseyNumber: 33, nationality: 'India', battingStyle: 'Left Handed', bowlingStyle: 'Right Arm Medium' },
      { name: 'Ritvik Soni', role: 'BOWLER', jerseyNumber: 19, nationality: 'India', bowlingStyle: 'Right Arm Leg Break' },
    ],
  },
]

async function main() {
  for (const teamData of teams) {
    const { players, ...teamDetails } = teamData

    const team = await prisma.team.upsert({
      where: { shortName: teamDetails.shortName },
      update: {},
      create: teamDetails,
    })

    const existingPlayers = await prisma.player.count({
      where: { teamId: team.id },
    })

    if (existingPlayers === 0) {
      await prisma.player.createMany({
        data: players.map(player => ({
          ...player,
          teamId: team.id,
        })),
      })
    }

    console.log(`Seeded: ${team.name}`)
  }
}

main()
  .catch(error => {
    console.error('Seeding failed:', error)
    process.exitCode = 1
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
