from app.models.provider import VerificationStatus
from app.services.provider_service import provider_service


def test_trust_score_verified_provider():
    score = provider_service.compute_trust_score(
        status=VerificationStatus.VERIFIED,
        completed_bookings=25,
        cancellations=0,
    )
    # Perfect verified provider should score near 5.0
    assert 4.5 <= score <= 5.0


def test_trust_score_penalizes_cancellations():
    high_score = provider_service.compute_trust_score(
        status=VerificationStatus.VERIFIED,
        completed_bookings=20,
        cancellations=0,
    )
    low_score = provider_service.compute_trust_score(
        status=VerificationStatus.VERIFIED,
        completed_bookings=20,
        cancellations=10,
    )
    assert low_score < high_score


def test_trust_score_pending_status():
    pending_score = provider_service.compute_trust_score(
        status=VerificationStatus.PENDING,
        completed_bookings=0,
        cancellations=0,
    )
    # Scaled properly between 0.0 and 5.0
    assert 1.0 <= pending_score <= 2.5
