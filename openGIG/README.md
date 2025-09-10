# Decentralized Gig Platform (Uber for STX)

A decentralized ride-sharing and gig economy platform built on the Stacks blockchain using Clarity smart contracts. This platform enables peer-to-peer ride-sharing with trustless payments, automated escrow, and decentralized dispute resolution.

## 🚀 Features

### Core Functionality
- **Driver Registration & Verification**: Secure onboarding with admin verification
- **Rider Registration**: Simple registration for ride requests
- **Ride Matching**: Decentralized ride request and acceptance system
- **Automated Escrow**: Trustless payment handling with automatic release
- **Rating System**: Bidirectional rating system for drivers and riders
- **Dispute Resolution**: Built-in dispute handling mechanism
- **Real-time Location**: Driver location tracking for efficient matching

### Economic Model
- **Platform Fee**: 5% fee on completed rides
- **Transparent Pricing**: On-chain fare calculation and distribution
- **Instant Payments**: Automatic payment release upon ride completion
- **Refund Protection**: Automatic refunds for overpayments and cancellations

## 🏗️ Architecture

### Smart Contract Structure

```
├── Constants & Error Codes
├── Data Storage Maps
│   ├── drivers
│   ├── riders
│   ├── rides
│   ├── driver-locations
│   ├── ride-escrows
│   └── disputes
├── Read-Only Functions
└── Public Functions
```

### Key Data Structures

#### Driver
```clarity
{
  wallet-address: principal,
  name: string,
  vehicle-type: string,
  license-plate: string,
  phone: string,
  status: uint,           // 0=offline, 1=available, 2=busy, 3=suspended
  rating: uint,           // 100-500 (1.0-5.0 stars)
  total-rides: uint,
  earnings: uint,
  created-at: uint,
  is-verified: bool
}
```

#### Ride
```clarity
{
  rider-id: uint,
  driver-id: optional uint,
  pickup-location: string,
  destination: string,
  distance: uint,
  estimated-fare: uint,
  actual-fare: uint,
  status: uint,           // 0=requested, 1=accepted, 2=started, 3=completed, 4=cancelled, 5=disputed
  requested-at: uint,
  accepted-at: optional uint,
  started-at: optional uint,
  completed-at: optional uint,
  rider-rating: optional uint,
  driver-rating: optional uint,
  notes: string
}
```

## 📋 Usage Guide

### For Drivers

#### 1. Register as Driver
```clarity
(contract-call? .gig-platform register-driver 
  "John Doe" 
  "Sedan" 
  "ABC123" 
  "+1234567890")
```

#### 2. Update Status
```clarity
;; Set status to available (1)
(contract-call? .gig-platform update-driver-status u1)
```

#### 3. Update Location
```clarity
(contract-call? .gig-platform update-driver-location 
  40748817    ;; latitude * 1000000
  -73985428)  ;; longitude * 1000000
```

#### 4. Accept Ride
```clarity
(contract-call? .gig-platform accept-ride u1)
```

#### 5. Complete Ride Flow
```clarity
;; Start ride
(contract-call? .gig-platform start-ride u1)

;; Complete ride with actual fare
(contract-call? .gig-platform complete-ride u1 u800000)
```

### For Riders

#### 1. Register as Rider
```clarity
(contract-call? .gig-platform register-rider 
  "Alice Smith" 
  "+1111111111")
```

#### 2. Request Ride
```clarity
(contract-call? .gig-platform request-ride 
  "123 Main St" 
  "456 Oak Ave" 
  u5000      ;; 5km in meters
  u1000000)  ;; 10 STX in microSTX
```

#### 3. Rate Driver
```clarity
(contract-call? .gig-platform rate-driver 
  u1    ;; ride-id
  u450  ;; rating (4.5 stars)
  "Great service!")
```

### For Platform Admins

#### Verify Driver
```clarity
(contract-call? .gig-platform verify-driver u1)
```

#### Withdraw Platform Fees
```clarity
(contract-call? .gig-platform withdraw-platform-fees u50000)
```

## 🔍 Read-Only Functions

### Get Information
```clarity
;; Get driver details
(contract-call? .gig-platform get-driver u1)

;; Get driver by wallet address
(contract-call? .gig-platform get-driver-by-wallet 'ST1ABC...)

;; Get ride details
(contract-call? .gig-platform get-ride u1)

;; Check platform treasury
(contract-call? .gig-platform get-platform-treasury)

;; Calculate platform fee
(contract-call? .gig-platform calculate-platform-fee u1000000)
```

## 💰 Economic Model

### Platform Fee Structure
- **Fee Rate**: 5% (500 basis points)
- **Fee Calculation**: `(fare * 500) / 10000`
- **Distribution**: 95% to driver, 5% to platform treasury

### Example Transaction (10 STX Ride)
```
Estimated Fare: 10.00 STX
Actual Fare: 8.00 STX
Platform Fee: 0.40 STX (5%)
Driver Earnings: 7.60 STX
Rider Refund: 2.00 STX (overpayment)
```

## 🛡️ Security Features

### Access Control
- **Driver Verification**: Only verified drivers can accept rides
- **Admin Functions**: Contract owner exclusive functions
- **Ride Authorization**: Only ride participants can modify rides

### Escrow Protection
- **Upfront Payment**: Riders pay estimated fare before ride starts
- **Automatic Release**: Payments released only upon completion
- **Refund Protection**: Automatic refunds for cancellations and overpayments

### Error Handling
- Comprehensive error codes for all failure scenarios
- Input validation for all parameters
- State validation for all transitions

## 🚦 Ride Status Flow

```
REQUESTED (0) → ACCEPTED (1) → STARTED (2) → COMPLETED (3)
    ↓              ↓              ↓
CANCELLED (4)  CANCELLED (4)  DISPUTED (5)
```

## 📊 Rating System

- **Scale**: 1.0 to 5.0 stars (represented as 100-500)
- **Initial Rating**: 5.0 stars for new users
- **Bidirectional**: Both drivers and riders can rate each other
- **Persistent**: Ratings stored with comments and timestamps

## 🔧 Development Setup

### Prerequisites
- [Clarinet](https://github.com/hirosystems/clarinet) for local development
- [Stacks CLI](https://docs.stacks.co/build-apps/references/stacks-cli) for deployment

### Local Testing
```bash
# Clone repository
git clone <repository-url>
cd decentralized-gig-platform

# Run tests
clarinet test

# Start local blockchain
clarinet console
```

### Deployment
```bash
# Deploy to testnet
clarinet deploy --testnet

# Deploy to mainnet
clarinet deploy --mainnet
```

## 📄 Error Codes Reference

| Code | Error | Description |
|------|-------|-------------|
| 100 | ERR_UNAUTHORIZED | User not authorized for action |
| 101 | ERR_DRIVER_NOT_FOUND | Driver does not exist |
| 102 | ERR_RIDER_NOT_FOUND | Rider does not exist |
| 103 | ERR_INVALID_AMOUNT | Invalid payment amount |
| 104 | ERR_INSUFFICIENT_BALANCE | Insufficient balance |
| 105 | ERR_RIDE_NOT_FOUND | Ride does not exist |
| 106 | ERR_RIDE_NOT_AVAILABLE | Ride not available |
| 107 | ERR_RIDE_ALREADY_ACCEPTED | Ride already accepted |
| 108 | ERR_INVALID_STATUS | Invalid status transition |
| 109 | ERR_DRIVER_NOT_AVAILABLE | Driver not available |
| 110 | ERR_ALREADY_REGISTERED | User already registered |
| 111 | ERR_INVALID_RATING | Rating outside valid range |
| 112 | ERR_DISPUTE_NOT_FOUND | Dispute does not exist |

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Write tests for new functionality
4. Ensure all tests pass
5. Submit a pull request

## 📝 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🆘 Support

For support and questions:
- Create an issue on GitHub
- Join our Discord community
- Check the documentation wiki

## 🔮 Roadmap

### Phase 1 (Current)
- ✅ Basic ride-sharing functionality
- ✅ Escrow and payment system
- ✅ Rating system
- ✅ Dispute resolution

### Phase 2 (Planned)
- 🔄 Multi-service support (delivery, freight)
- 🔄 Dynamic pricing algorithms
- 🔄 Driver incentive programs
- 🔄 Integration with mapping services

### Phase 3 (Future)
- 🔮 Cross-chain compatibility
- 🔮 DAO governance
- 🔮 NFT-based driver licenses
- 🔮 Carbon offset tracking

## 📈 Metrics & Analytics

The platform tracks key metrics:
- Total rides completed
- Average ratings
- Platform revenue
- Driver earnings
- Geographic distribution

---

**Built with ❤️ on Stacks blockchain**

*Empowering the future of decentralized transportation*