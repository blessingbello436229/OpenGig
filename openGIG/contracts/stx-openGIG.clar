;; Decentralized Gig Platform (Uber for STX)
;; A decentralized ride-sharing and gig economy platform

;; Constants
(define-constant CONTRACT_OWNER tx-sender)
(define-constant ERR_UNAUTHORIZED (err u100))
(define-constant ERR_DRIVER_NOT_FOUND (err u101))
(define-constant ERR_RIDER_NOT_FOUND (err u102))
(define-constant ERR_INVALID_AMOUNT (err u103))
(define-constant ERR_INSUFFICIENT_BALANCE (err u104))
(define-constant ERR_RIDE_NOT_FOUND (err u105))
(define-constant ERR_RIDE_NOT_AVAILABLE (err u106))
(define-constant ERR_RIDE_ALREADY_ACCEPTED (err u107))
(define-constant ERR_INVALID_STATUS (err u108))
(define-constant ERR_DRIVER_NOT_AVAILABLE (err u109))
(define-constant ERR_ALREADY_REGISTERED (err u110))
(define-constant ERR_INVALID_RATING (err u111))
(define-constant ERR_DISPUTE_NOT_FOUND (err u112))

;; Platform fee (5% = 500 basis points)
(define-constant PLATFORM_FEE_BASIS_POINTS u500)
(define-constant BASIS_POINTS_DIVISOR u10000)

;; Data Variables
(define-data-var next-driver-id uint u1)
(define-data-var next-rider-id uint u1)
(define-data-var next-ride-id uint u1)
(define-data-var next-dispute-id uint u1)
(define-data-var platform-treasury uint u0)

;; Driver Status Enum
(define-constant DRIVER_STATUS_OFFLINE u0)
(define-constant DRIVER_STATUS_AVAILABLE u1)
(define-constant DRIVER_STATUS_BUSY u2)
(define-constant DRIVER_STATUS_SUSPENDED u3)

;; Ride Status Enum
(define-constant RIDE_STATUS_REQUESTED u0)
(define-constant RIDE_STATUS_ACCEPTED u1)
(define-constant RIDE_STATUS_STARTED u2)
(define-constant RIDE_STATUS_COMPLETED u3)
(define-constant RIDE_STATUS_CANCELLED u4)
(define-constant RIDE_STATUS_DISPUTED u5)

;; Driver Registration
(define-map drivers
    { driver-id: uint }
    {
        wallet-address: principal,
        name: (string-ascii 50),
        vehicle-type: (string-ascii 30),
        license-plate: (string-ascii 15),
        phone: (string-ascii 20),
        status: uint,
        rating: uint,
        total-rides: uint,
        earnings: uint,
        created-at: uint,
        is-verified: bool
    }
)

;; Rider Registration
(define-map riders
    { rider-id: uint }
    {
        wallet-address: principal,
        name: (string-ascii 50),
        phone: (string-ascii 20),
        rating: uint,
        total-rides: uint,
        created-at: uint
    }
)

;; Ride Requests
(define-map rides
    { ride-id: uint }
    {
        rider-id: uint,
        driver-id: (optional uint),
        pickup-location: (string-ascii 100),
        destination: (string-ascii 100),
        distance: uint,
        estimated-fare: uint,
        actual-fare: uint,
        status: uint,
        requested-at: uint,
        accepted-at: (optional uint),
        started-at: (optional uint),
        completed-at: (optional uint),
        rider-rating: (optional uint),
        driver-rating: (optional uint),
        notes: (string-ascii 200)
    }
)

;; Driver Location (for matching)
(define-map driver-locations
    { driver-id: uint }
    {
        latitude: int,
        longitude: int,
        updated-at: uint
    }
)

;; Wallet Address Mappings
(define-map driver-wallets
    { wallet-address: principal }
    { driver-id: uint }
)

(define-map rider-wallets
    { wallet-address: principal }
    { rider-id: uint }
)

;; Ride Payments (Escrow)
(define-map ride-escrows
    { ride-id: uint }
    {
        amount: uint,
        deposited-at: uint,
        released: bool
    }
)

;; Disputes
(define-map disputes
    { dispute-id: uint }
    {
        ride-id: uint,
        reporter: principal,
        reason: (string-ascii 200),
        status: uint,
        created-at: uint,
        resolved-at: (optional uint),
        resolution: (optional (string-ascii 200))
    }
)

;; Driver Ratings History
(define-map driver-ratings
    { driver-id: uint, ride-id: uint }
    {
        rating: uint,
        comment: (string-ascii 100),
        created-at: uint
    }
)

;; Rider Ratings History
(define-map rider-ratings
    { rider-id: uint, ride-id: uint }
    {
        rating: uint,
        comment: (string-ascii 100),
        created-at: uint
    }
)

;; Read-only functions

;; Get driver details
(define-read-only (get-driver (driver-id uint))
    (map-get? drivers { driver-id: driver-id })
)

;; Get driver by wallet
(define-read-only (get-driver-by-wallet (wallet principal))
    (match (map-get? driver-wallets { wallet-address: wallet })
        driver-data (get-driver (get driver-id driver-data))
        none
    )
)

;; Get rider details
(define-read-only (get-rider (rider-id uint))
    (map-get? riders { rider-id: rider-id })
)

;; Get rider by wallet
(define-read-only (get-rider-by-wallet (wallet principal))
    (match (map-get? rider-wallets { wallet-address: wallet })
        rider-data (get-rider (get rider-id rider-data))
        none
    )
)

;; Get ride details
(define-read-only (get-ride (ride-id uint))
    (map-get? rides { ride-id: ride-id })
)

;; Get driver location
(define-read-only (get-driver-location (driver-id uint))
    (map-get? driver-locations { driver-id: driver-id })
)

;; Get ride escrow
(define-read-only (get-ride-escrow (ride-id uint))
    (map-get? ride-escrows { ride-id: ride-id })
)

;; Get dispute
(define-read-only (get-dispute (dispute-id uint))
    (map-get? disputes { dispute-id: dispute-id })
)

;; Calculate platform fee
(define-read-only (calculate-platform-fee (amount uint))
    (/ (* amount PLATFORM_FEE_BASIS_POINTS) BASIS_POINTS_DIVISOR)
)

;; Get platform treasury balance
(define-read-only (get-platform-treasury)
    (var-get platform-treasury)
)

;; Check if driver is available
(define-read-only (is-driver-available (driver-id uint))
    (match (get-driver driver-id)
        driver (is-eq (get status driver) DRIVER_STATUS_AVAILABLE)
        false
    )
)

;; Public functions

;; Register as driver
(define-public (register-driver 
    (name (string-ascii 50))
    (vehicle-type (string-ascii 30))
    (license-plate (string-ascii 15))
    (phone (string-ascii 20))
)
    (let
        (
            (driver-id (var-get next-driver-id))
        )
        (asserts! (is-none (map-get? driver-wallets { wallet-address: tx-sender })) ERR_ALREADY_REGISTERED)
        
        (map-set drivers
            { driver-id: driver-id }
            {
                wallet-address: tx-sender,
                name: name,
                vehicle-type: vehicle-type,
                license-plate: license-plate,
                phone: phone,
                status: DRIVER_STATUS_OFFLINE,
                rating: u500, ;; Start with 5.0 rating (500 = 5.00)
                total-rides: u0,
                earnings: u0,
                created-at: stacks-block-height,
                is-verified: false
            }
        )
        
        (map-set driver-wallets
            { wallet-address: tx-sender }
            { driver-id: driver-id }
        )
        
        (var-set next-driver-id (+ driver-id u1))
        (ok driver-id)
    )
)

;; Register as rider
(define-public (register-rider 
    (name (string-ascii 50))
    (phone (string-ascii 20))
)
    (let
        (
            (rider-id (var-get next-rider-id))
        )
        (asserts! (is-none (map-get? rider-wallets { wallet-address: tx-sender })) ERR_ALREADY_REGISTERED)
        
        (map-set riders
            { rider-id: rider-id }
            {
                wallet-address: tx-sender,
                name: name,
                phone: phone,
                rating: u500, ;; Start with 5.0 rating
                total-rides: u0,
                created-at: stacks-block-height
            }
        )
        
        (map-set rider-wallets
            { wallet-address: tx-sender }
            { rider-id: rider-id }
        )
        
        (var-set next-rider-id (+ rider-id u1))
        (ok rider-id)
    )
)

;; Update driver status
(define-public (update-driver-status (new-status uint))
    (let
        (
            (driver-data (unwrap! (get-driver-by-wallet tx-sender) ERR_DRIVER_NOT_FOUND))
            (driver-id (unwrap! (map-get? driver-wallets { wallet-address: tx-sender }) ERR_DRIVER_NOT_FOUND))
        )
        (asserts! (<= new-status DRIVER_STATUS_SUSPENDED) ERR_INVALID_STATUS)
        
        (map-set drivers
            { driver-id: (get driver-id driver-id) }
            (merge driver-data { status: new-status })
        )
        (ok true)
    )
)

;; Update driver location
(define-public (update-driver-location (latitude int) (longitude int))
    (let
        (
            (driver-id-data (unwrap! (map-get? driver-wallets { wallet-address: tx-sender }) ERR_DRIVER_NOT_FOUND))
        )
        (map-set driver-locations
            { driver-id: (get driver-id driver-id-data) }
            {
                latitude: latitude,
                longitude: longitude,
                updated-at: stacks-block-height
            }
        )
        (ok true)
    )
)

;; Request a ride
(define-public (request-ride 
    (pickup-location (string-ascii 100))
    (destination (string-ascii 100))
    (distance uint)
    (estimated-fare uint)
)
    (let
        (
            (ride-id (var-get next-ride-id))
            (rider-id-data (unwrap! (map-get? rider-wallets { wallet-address: tx-sender }) ERR_RIDER_NOT_FOUND))
        )
        (asserts! (> estimated-fare u0) ERR_INVALID_AMOUNT)
        
        ;; Create ride request
        (map-set rides
            { ride-id: ride-id }
            {
                rider-id: (get rider-id rider-id-data),
                driver-id: none,
                pickup-location: pickup-location,
                destination: destination,
                distance: distance,
                estimated-fare: estimated-fare,
                actual-fare: u0,
                status: RIDE_STATUS_REQUESTED,
                requested-at: stacks-block-height,
                accepted-at: none,
                started-at: none,
                completed-at: none,
                rider-rating: none,
                driver-rating: none,
                notes: ""
            }
        )
        
        ;; Create escrow (rider pays upfront)
        (try! (stx-transfer? estimated-fare tx-sender (as-contract tx-sender)))
        (map-set ride-escrows
            { ride-id: ride-id }
            {
                amount: estimated-fare,
                deposited-at: stacks-block-height,
                released: false
            }
        )
        
        (var-set next-ride-id (+ ride-id u1))
        (ok ride-id)
    )
)

;; Accept a ride (driver)
(define-public (accept-ride (ride-id uint))
    (let
        (
            (ride-data (unwrap! (get-ride ride-id) ERR_RIDE_NOT_FOUND))
            (driver-id-data (unwrap! (map-get? driver-wallets { wallet-address: tx-sender }) ERR_DRIVER_NOT_FOUND))
            (driver-data (unwrap! (get-driver (get driver-id driver-id-data)) ERR_DRIVER_NOT_FOUND))
        )
        (asserts! (is-eq (get status ride-data) RIDE_STATUS_REQUESTED) ERR_RIDE_NOT_AVAILABLE)
        (asserts! (is-eq (get status driver-data) DRIVER_STATUS_AVAILABLE) ERR_DRIVER_NOT_AVAILABLE)
        (asserts! (get is-verified driver-data) ERR_UNAUTHORIZED)
        
        ;; Update ride with driver info
        (map-set rides
            { ride-id: ride-id }
            (merge ride-data {
                driver-id: (some (get driver-id driver-id-data)),
                status: RIDE_STATUS_ACCEPTED,
                accepted-at: (some stacks-block-height)
            })
        )
        
        ;; Update driver status to busy
        (map-set drivers
            { driver-id: (get driver-id driver-id-data) }
            (merge driver-data { status: DRIVER_STATUS_BUSY })
        )
        
        (ok true)
    )
)

;; Start ride (driver)
(define-public (start-ride (ride-id uint))
    (let
        (
            (ride-data (unwrap! (get-ride ride-id) ERR_RIDE_NOT_FOUND))
            (driver-id-data (unwrap! (map-get? driver-wallets { wallet-address: tx-sender }) ERR_DRIVER_NOT_FOUND))
        )
        (asserts! (is-eq (get status ride-data) RIDE_STATUS_ACCEPTED) ERR_INVALID_STATUS)
        (asserts! (is-eq (get driver-id ride-data) (some (get driver-id driver-id-data))) ERR_UNAUTHORIZED)
        
        (map-set rides
            { ride-id: ride-id }
            (merge ride-data {
                status: RIDE_STATUS_STARTED,
                started-at: (some stacks-block-height)
            })
        )
        (ok true)
    )
)

;; Complete ride (driver)
(define-public (complete-ride (ride-id uint) (actual-fare uint))
    (let
        (
            (ride-data (unwrap! (get-ride ride-id) ERR_RIDE_NOT_FOUND))
            (driver-id-data (unwrap! (map-get? driver-wallets { wallet-address: tx-sender }) ERR_DRIVER_NOT_FOUND))
            (driver-data (unwrap! (get-driver (get driver-id driver-id-data)) ERR_DRIVER_NOT_FOUND))
            (escrow-data (unwrap! (get-ride-escrow ride-id) ERR_RIDE_NOT_FOUND))
            (platform-fee (calculate-platform-fee actual-fare))
            (driver-payment (- actual-fare platform-fee))
        )
        (asserts! (is-eq (get status ride-data) RIDE_STATUS_STARTED) ERR_INVALID_STATUS)
        (asserts! (is-eq (get driver-id ride-data) (some (get driver-id driver-id-data))) ERR_UNAUTHORIZED)
        (asserts! (> actual-fare u0) ERR_INVALID_AMOUNT)
        (asserts! (not (get released escrow-data)) ERR_RIDE_NOT_AVAILABLE)
        
        ;; Update ride status
        (map-set rides
            { ride-id: ride-id }
            (merge ride-data {
                actual-fare: actual-fare,
                status: RIDE_STATUS_COMPLETED,
                completed-at: (some stacks-block-height)
            })
        )
        
        ;; Release payment to driver
        (try! (as-contract (stx-transfer? driver-payment tx-sender (get wallet-address driver-data))))
        
        ;; Update platform treasury
        (var-set platform-treasury (+ (var-get platform-treasury) platform-fee))
        
        ;; Mark escrow as released
        (map-set ride-escrows
            { ride-id: ride-id }
            (merge escrow-data { released: true })
        )
        
        ;; Update driver stats
        (map-set drivers
            { driver-id: (get driver-id driver-id-data) }
            (merge driver-data {
                status: DRIVER_STATUS_AVAILABLE,
                total-rides: (+ (get total-rides driver-data) u1),
                earnings: (+ (get earnings driver-data) driver-payment)
            })
        )
        
        ;; Refund excess to rider if actual fare is less than estimated
        (if (< actual-fare (get estimated-fare ride-data))
            (let
                (
                    (refund-amount (- (get estimated-fare ride-data) actual-fare))
                    (rider-data (unwrap! (get-rider (get rider-id ride-data)) ERR_RIDER_NOT_FOUND))
                )
                (try! (as-contract (stx-transfer? refund-amount tx-sender (get wallet-address rider-data))))
                (ok true)
            )
            (ok true)
        )
    )
)

;; Cancel ride
(define-public (cancel-ride (ride-id uint) (reason (string-ascii 200)))
    (let
        (
            (ride-data (unwrap! (get-ride ride-id) ERR_RIDE_NOT_FOUND))
            (escrow-data (unwrap! (get-ride-escrow ride-id) ERR_RIDE_NOT_FOUND))
            (rider-data (unwrap! (get-rider (get rider-id ride-data)) ERR_RIDER_NOT_FOUND))
            (is-rider (is-eq tx-sender (get wallet-address rider-data)))
            (is-driver (match (get driver-id ride-data)
                driver-id (let
                    (
                        (driver-data (unwrap! (get-driver driver-id) ERR_DRIVER_NOT_FOUND))
                    )
                    (is-eq tx-sender (get wallet-address driver-data))
                )
                false
            ))
        )
        ;; Only rider or assigned driver can cancel
        (asserts! (or is-rider is-driver) ERR_UNAUTHORIZED)
        
        (asserts! (< (get status ride-data) RIDE_STATUS_STARTED) ERR_INVALID_STATUS)
        (asserts! (not (get released escrow-data)) ERR_RIDE_NOT_AVAILABLE)
        
        ;; Update ride status
        (map-set rides
            { ride-id: ride-id }
            (merge ride-data {
                status: RIDE_STATUS_CANCELLED,
                notes: reason
            })
        )
        
        ;; Refund to rider
        (try! (as-contract (stx-transfer? (get amount escrow-data) tx-sender (get wallet-address rider-data))))
        
        ;; Mark escrow as released
        (map-set ride-escrows
            { ride-id: ride-id }
            (merge escrow-data { released: true })
        )
        
        ;; Update driver status if assigned
        (match (get driver-id ride-data)
            driver-id (let
                (
                    (driver-data (unwrap! (get-driver driver-id) ERR_DRIVER_NOT_FOUND))
                )
                (map-set drivers
                    { driver-id: driver-id }
                    (merge driver-data { status: DRIVER_STATUS_AVAILABLE })
                )
                (ok true)
            )
            (ok true)
        )
    )
)

;; Rate driver (rider)
(define-public (rate-driver (ride-id uint) (rating uint) (comment (string-ascii 100)))
    (let
        (
            (ride-data (unwrap! (get-ride ride-id) ERR_RIDE_NOT_FOUND))
            (rider-id-data (unwrap! (map-get? rider-wallets { wallet-address: tx-sender }) ERR_RIDER_NOT_FOUND))
        )
        (asserts! (is-eq (get status ride-data) RIDE_STATUS_COMPLETED) ERR_INVALID_STATUS)
        (asserts! (is-eq (get rider-id ride-data) (get rider-id rider-id-data)) ERR_UNAUTHORIZED)
        (asserts! (and (>= rating u100) (<= rating u500)) ERR_INVALID_RATING)
        
        ;; Update ride with rating
        (map-set rides
            { ride-id: ride-id }
            (merge ride-data { driver-rating: (some rating) })
        )
        
        ;; Store detailed rating
        (map-set driver-ratings
            { driver-id: (unwrap! (get driver-id ride-data) ERR_DRIVER_NOT_FOUND), ride-id: ride-id }
            {
                rating: rating,
                comment: comment,
                created-at: stacks-block-height
            }
        )
        
        (ok true)
    )
)

;; Rate rider (driver)
(define-public (rate-rider (ride-id uint) (rating uint) (comment (string-ascii 100)))
    (let
        (
            (ride-data (unwrap! (get-ride ride-id) ERR_RIDE_NOT_FOUND))
            (driver-id-data (unwrap! (map-get? driver-wallets { wallet-address: tx-sender }) ERR_DRIVER_NOT_FOUND))
        )
        (asserts! (is-eq (get status ride-data) RIDE_STATUS_COMPLETED) ERR_INVALID_STATUS)
        (asserts! (is-eq (get driver-id ride-data) (some (get driver-id driver-id-data))) ERR_UNAUTHORIZED)
        (asserts! (and (>= rating u100) (<= rating u500)) ERR_INVALID_RATING)
        
        ;; Update ride with rating
        (map-set rides
            { ride-id: ride-id }
            (merge ride-data { rider-rating: (some rating) })
        )
        
        ;; Store detailed rating
        (map-set rider-ratings
            { rider-id: (get rider-id ride-data), ride-id: ride-id }
            {
                rating: rating,
                comment: comment,
                created-at: stacks-block-height
            }
        )
        
        (ok true)
    )
)

;; Create dispute
(define-public (create-dispute (ride-id uint) (reason (string-ascii 200)))
    (let
        (
            (dispute-id (var-get next-dispute-id))
            (ride-data (unwrap! (get-ride ride-id) ERR_RIDE_NOT_FOUND))
            (rider-data (unwrap! (get-rider (get rider-id ride-data)) ERR_RIDER_NOT_FOUND))
            (is-rider (is-eq tx-sender (get wallet-address rider-data)))
            (is-driver (match (get driver-id ride-data)
                driver-id (let
                    (
                        (driver-data (unwrap! (get-driver driver-id) ERR_DRIVER_NOT_FOUND))
                    )
                    (is-eq tx-sender (get wallet-address driver-data))
                )
                false
            ))
        )
        ;; Only ride participants can create disputes
        (asserts! (or is-rider is-driver) ERR_UNAUTHORIZED)
        
        (map-set disputes
            { dispute-id: dispute-id }
            {
                ride-id: ride-id,
                reporter: tx-sender,
                reason: reason,
                status: u0, ;; Open
                created-at: stacks-block-height,
                resolved-at: none,
                resolution: none
            }
        )
        
        ;; Update ride status
        (map-set rides
            { ride-id: ride-id }
            (merge ride-data { status: RIDE_STATUS_DISPUTED })
        )
        
        (var-set next-dispute-id (+ dispute-id u1))
        (ok dispute-id)
    )
)

;; Verify driver (admin only)
(define-public (verify-driver (driver-id uint))
    (let
        (
            (driver-data (unwrap! (get-driver driver-id) ERR_DRIVER_NOT_FOUND))
        )
        (asserts! (is-eq tx-sender CONTRACT_OWNER) ERR_UNAUTHORIZED)
        
        (map-set drivers
            { driver-id: driver-id }
            (merge driver-data { is-verified: true })
        )
        (ok true)
    )
)

;; Withdraw platform fees (admin only)
(define-public (withdraw-platform-fees (amount uint))
    (begin
        (asserts! (is-eq tx-sender CONTRACT_OWNER) ERR_UNAUTHORIZED)
        (asserts! (<= amount (var-get platform-treasury)) ERR_INSUFFICIENT_BALANCE)
        
        (try! (as-contract (stx-transfer? amount tx-sender CONTRACT_OWNER)))
        (var-set platform-treasury (- (var-get platform-treasury) amount))
        (ok true)
    )
)