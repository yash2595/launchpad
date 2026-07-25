from fastapi import APIRouter

router = APIRouter()


@router.get("/", tags=["Health"])
async def health():
    return {
        "status": "success",
        "message": "MantraSetu AI Backend is running.",
        "version": "1.0.0",
    }
