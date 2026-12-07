from getpass import getpass

from pydantic import EmailStr, TypeAdapter, ValidationError
from sqlalchemy import select

from app.database import get_session_factory
from app.models import User
from app.security import hash_password


def main() -> None:
    if input("Create or promote the first Assessly Admin? Type CREATE to continue: ").strip() != "CREATE":
        raise SystemExit("Admin bootstrap cancelled.")

    full_name = input("Admin full name: ").strip()
    try:
        email = str(TypeAdapter(EmailStr).validate_python(input("Admin email: ").strip())).lower()
    except ValidationError as error:
        raise SystemExit("Enter a valid Admin email address.") from error
    password = getpass("Admin password (12+ characters): ")
    confirmation = getpass("Confirm Admin password: ")
    if len(full_name) < 2:
        raise SystemExit("Full name must be at least 2 characters.")
    if len(password) < 12:
        raise SystemExit("Password must be at least 12 characters.")
    if password != confirmation:
        raise SystemExit("Passwords do not match.")

    with get_session_factory()() as db:
        if db.scalar(select(User.id).where(User.role == "admin")):
            raise SystemExit("An Admin already exists; bootstrap is only for the first Admin.")
        existing_user = db.scalar(select(User).where(User.email == email))
        if existing_user is not None:
            if existing_user.role != "candidate":
                raise SystemExit("The requested account cannot be promoted to Admin.")
            if input("Promote this existing Candidate account? Type PROMOTE to continue: ").strip() != "PROMOTE":
                raise SystemExit("Candidate promotion cancelled.")
            existing_user.full_name = full_name
            existing_user.password_hash = hash_password(password)
            existing_user.role = "admin"
            existing_user.is_active = True
        else:
            db.add(
                User(
                    full_name=full_name,
                    email=email,
                    password_hash=hash_password(password),
                    role="admin",
                )
            )
        db.commit()
    print(f"Admin account is ready for {email}.")


if __name__ == "__main__":
    main()
