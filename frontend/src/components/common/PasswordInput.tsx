import { forwardRef, useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'

type Props = Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'>

/**
 * 비밀번호 입력칸 + 눈 아이콘(보기/숨기기).
 * className은 input에 그대로 적용되고, 아이콘 자리를 위해 오른쪽 여백(pr-11)이 추가됩니다.
 */
const PasswordInput = forwardRef<HTMLInputElement, Props>(({ className = '', ...props }, ref) => {
  const [show, setShow] = useState(false)
  return (
    <div className="relative">
      <input ref={ref} {...props} type={show ? 'text' : 'password'} className={`${className} pr-11`} />
      <button
        type="button"
        onClick={() => setShow(s => !s)}
        onMouseDown={e => e.preventDefault()}   // 입력칸 포커스 유지
        className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-gray-400 hover:text-gray-600"
        aria-label={show ? '비밀번호 숨기기' : '비밀번호 보기'}
        title={show ? '비밀번호 숨기기' : '비밀번호 보기'}>
        {show ? <EyeOff size={18} /> : <Eye size={18} />}
      </button>
    </div>
  )
})

PasswordInput.displayName = 'PasswordInput'
export default PasswordInput
